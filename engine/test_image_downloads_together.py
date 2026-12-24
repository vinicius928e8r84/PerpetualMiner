import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

import google_images
import image_real_first
from cota_das_fotos import CotaDasFotos
from image_real_first import RealFirst

TOO_LONG = 10


class Room:
    def __init__(self, together):
        self.lock, self.inside, self.peak = threading.Lock(), 0, 0
        self.everyone = threading.Barrier(together)

    def visit(self, stay_until=None):
        with self.lock:
            self.inside += 1
            self.peak = max(self.peak, self.inside)
        try:
            if stay_until and not stay_until.wait(timeout=TOO_LONG):
                raise TimeoutError
            self.everyone.wait(timeout=TOO_LONG)
        finally:
            with self.lock:
                self.inside -= 1


def candidates(count):
    return [{"url": f"mock://photo/{i}", "query": "q"} for i in range(count)]


def download_all(folder, count, download):
    real = RealFirst.__new__(RealFirst)
    real.collected = candidates(count)
    with mock.patch.object(google_images, "download_candidate", download):
        return real._download(Path(folder))


class PhotosDownloadTogether(unittest.TestCase):
    def download_all(self, count, download):
        with tempfile.TemporaryDirectory() as tmp:
            return download_all(tmp, count, download)

    def test_the_photos_come_back_in_the_order_they_were_collected_even_when_the_first_one_finishes_last(self):
        lock, finished, all_the_others = threading.Lock(), [], threading.Event()

        def download(meta, dest):
            index = int(meta["url"].rsplit("/", 1)[1])
            if index == 0:
                self.assertTrue(all_the_others.wait(timeout=TOO_LONG))
            with lock:
                finished.append(index)
                if len(finished) == 7:
                    all_the_others.set()
            return index != 3

        got = self.download_all(8, download)
        self.assertEqual(finished[-1], 0)
        self.assertEqual([item["meta"]["url"] for item in got], [f"mock://photo/{i}" for i in (0, 1, 2, 4, 5, 6, 7)])
        self.assertEqual({item["meta"]["kind"] for item in got}, {"real"})
        self.assertEqual([Path(item["path"]).name for item in got], [f"real_{i}.png" for i in (0, 1, 2, 4, 5, 6, 7)])

    def test_up_to_the_limit_at_once_and_never_more(self):
        room = Room(image_real_first.PHOTOS_AT_ONCE)
        self.download_all(4 * image_real_first.PHOTOS_AT_ONCE, lambda meta, dest: room.visit() or True)
        self.assertEqual(room.peak, image_real_first.PHOTOS_AT_ONCE)

    def test_a_download_that_breaks_reaches_who_asked(self):
        def download(meta, dest):
            raise RuntimeError(meta["url"])

        with self.assertRaisesRegex(RuntimeError, "mock://photo/0"):
            self.download_all(1, download)


CLOSES_IN_THE_MIDDLE_OF_THE_DECODES = """
import os, sys, threading, time
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import google_images
from image_real_first import RealFirst
decoding = threading.Barrier(google_images.PHOTO_DECODES_AT_ONCE + 1)
def decode(data, target_format):
    os.write(1, b"started\\n")
    decoding.wait(10)
    time.sleep(float(sys.argv[3]))
    os.write(1, b"finished\\n")
    return data, "image/png"
google_images._ler = lambda url, limit: b"x" * 32
google_images.normalize_image_bytes = decode
google_images.LONGEST_WAIT_FOR_THE_DECODES = float(sys.argv[4])
real = RealFirst.__new__(RealFirst)
real.collected = [{"url": f"mock://photo/{i}"} for i in range(24)]
threading.Thread(target=real._download, args=(Path(sys.argv[2]),), daemon=True).start()
decoding.wait(10)
"""


class ClosingAnki(unittest.TestCase):
    def test_a_download_that_hangs_does_not_hold_the_program_open(self):
        program = """
import sys, tempfile, threading
sys.path.insert(0, sys.argv[1])
from test_image_downloads_together import download_all
hanging = threading.Event()
def download(meta, dest):
    hanging.set()
    threading.Event().wait()
threading.Thread(target=download_all, args=(tempfile.gettempdir(), 6, download), daemon=True).start()
sys.exit(0 if hanging.wait(10) else 3)
"""
        self.assertEqual(self.run_until_it_closes(program).returncode, 0)

    def test_the_photos_being_decoded_finish_before_the_program_ends_and_no_other_one_starts(self):
        closed = self.close_in_the_middle_of_decodes_that_take(1, longest_wait=30)
        at_once = google_images.PHOTO_DECODES_AT_ONCE
        self.assertEqual((closed.returncode, closed.stdout.split()), (0, at_once * ["started"] + at_once * ["finished"]))

    def test_a_decode_that_never_ends_does_not_hold_the_program_open_forever(self):
        closed = self.close_in_the_middle_of_decodes_that_take(3600, longest_wait=0.1)
        self.assertEqual((closed.returncode, closed.stdout.split()), (0, google_images.PHOTO_DECODES_AT_ONCE * ["started"]))

    def close_in_the_middle_of_decodes_that_take(self, seconds, longest_wait):
        with tempfile.TemporaryDirectory() as tmp:
            return self.run_until_it_closes(CLOSES_IN_THE_MIDDLE_OF_THE_DECODES, tmp, str(seconds), str(longest_wait))

    def run_until_it_closes(self, program, *arguments):
        here = str(Path(__file__).parent)
        return subprocess.run([sys.executable, "-c", program, here, *arguments], timeout=60, stdout=subprocess.PIPE, text=True)


class PhotosAreCappedForTheWholeProcess(unittest.TestCase):
    def save_all(self, count, all_started=None):
        with tempfile.TemporaryDirectory() as tmp:
            saved = []
            threads = [
                threading.Thread(target=lambda i=i: saved.append(google_images._gravou_a_foto(f"http://x/{i}", Path(tmp, str(i)))))
                for i in range(count)
            ]
            for thread in threads:
                thread.start()
            if all_started:
                all_started.set()
            for thread in threads:
                thread.join()
            return saved

    def test_cards_downloading_together_never_open_more_reads_than_the_cap(self):
        room, all_started = Room(google_images.PHOTO_READS_AT_ONCE), threading.Event()
        with mock.patch.object(google_images, "_ler", lambda url, limit: room.visit(stay_until=all_started)):
            self.save_all(5 * google_images.PHOTO_READS_AT_ONCE, all_started)
        self.assertEqual(room.peak, google_images.PHOTO_READS_AT_ONCE)

    def test_fewer_photos_are_decoded_at_once_than_are_read_and_the_others_keep_being_read(self):
        photos = 2 * google_images.PHOTO_READS_AT_ONCE
        room, lock, read_so_far, all_read = Room(google_images.PHOTO_DECODES_AT_ONCE), threading.Lock(), [], threading.Event()

        def read(url, limit):
            with lock:
                read_so_far.append(url)
                if len(read_so_far) == photos:
                    all_read.set()
            return b"x" * 32

        def decode(data, target_format):
            room.visit(stay_until=all_read)
            return data, "image/png"

        with mock.patch.object(google_images, "_ler", read), mock.patch.object(google_images, "normalize_image_bytes", decode):
            saved = self.save_all(photos)
        self.assertEqual(saved, photos * [True])
        self.assertEqual(room.peak, google_images.PHOTO_DECODES_AT_ONCE)
        self.assertLess(google_images.PHOTO_DECODES_AT_ONCE, google_images.PHOTO_READS_AT_ONCE)


class SearchesGoInWaves(unittest.TestCase):
    def search(self, queries, per_page, limit=24, together=1):
        real = RealFirst.__new__(RealFirst)
        real.queries, real.collected, real.seen_urls, real.query_stats = queries, [], set(), []
        real.pipeline = mock.Mock(real_total_candidate_limit=limit, real_candidate_limit=8, openverse_hosts={}, cota_das_fotos=CotaDasFotos())
        asked, room = [], Room(together)

        def search_candidates(query, limit=8, **hosts):
            asked.append(query)
            room.visit()
            return [{"url": f"mock://{query}/{i}"} for i in range(per_page)]

        with mock.patch.object(google_images, "search_candidates", search_candidates):
            real._search()
        return real, asked, room.peak

    def test_full_pages_ask_exactly_the_three_searches_the_sequential_order_asked_and_all_at_once(self):
        real, asked, at_once = self.search([f"q{i}" for i in range(6)], per_page=8, together=3)
        self.assertEqual((sorted(asked), len(real.collected), [s["query"] for s in real.query_stats]), (["q0", "q1", "q2"], 24, ["q0", "q1", "q2"]))
        self.assertEqual(at_once, 3)

    def test_short_pages_ask_for_another_wave_in_the_order_of_the_queries_until_full_or_out_of_queries(self):
        real, asked, _ = self.search([f"q{i}" for i in range(6)], per_page=2)
        self.assertEqual((sorted(asked), len(real.collected)), ([f"q{i}" for i in range(6)], 12))
        self.assertEqual([s["query"] for s in real.query_stats], [f"q{i}" for i in range(6)])

    def test_the_same_photo_in_two_queries_is_collected_once(self):
        real = RealFirst.__new__(RealFirst)
        real.queries, real.collected, real.seen_urls, real.query_stats = ["a", "b"], [], set(), []
        real.pipeline = mock.Mock(real_total_candidate_limit=24, real_candidate_limit=8, openverse_hosts={}, cota_das_fotos=CotaDasFotos())
        with mock.patch.object(google_images, "search_candidates", lambda query, limit=8, **hosts: [{"url": "mock://same"}]):
            real._search()
        self.assertEqual(([m["url"] for m in real.collected], [s["unique_candidates"] for s in real.query_stats]), (["mock://same"], [1, 0]))


if __name__ == "__main__":
    unittest.main()
