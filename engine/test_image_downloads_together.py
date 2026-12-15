import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

import google_images
import image_real_first
from image_real_first import RealFirst




def candidates(count):
    return [{"url": f"mock://photo/{i}", "query": "q"} for i in range(count)]


class PhotosDownloadTogether(unittest.TestCase):
    def download_all(self, count, download):
        real = RealFirst.__new__(RealFirst)
        real.collected = candidates(count)
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(google_images, "download_candidate", download):
            return real._download(Path(tmp))

    def test_the_photos_come_back_in_the_order_they_were_collected_even_when_they_finish_out_of_order(self):
        def download(meta, dest):
            index = int(meta["url"].rsplit("/", 1)[1])
            time.sleep(0.05 if index % 2 == 0 else 0)
            dest.write_bytes(b"x")
            return index != 3

        got = self.download_all(8, download)
        self.assertEqual([item["meta"]["url"] for item in got], [f"mock://photo/{i}" for i in (0, 1, 2, 4, 5, 6, 7)])
        self.assertEqual({item["meta"]["kind"] for item in got}, {"real"})
        self.assertEqual([Path(item["path"]).name for item in got], [f"real_{i}.png" for i in (0, 1, 2, 4, 5, 6, 7)])

    def test_up_to_the_limit_at_once_and_never_more(self):
        lock, state = threading.Lock(), {"now": 0, "peak": 0}

        def download(meta, dest):
            with lock:
                state["now"] += 1
                state["peak"] = max(state["peak"], state["now"])
            time.sleep(0.03)
            with lock:
                state["now"] -= 1
            dest.write_bytes(b"x")
            return True

        self.download_all(24, download)
        self.assertGreater(state["peak"], 1)
        self.assertLessEqual(state["peak"], image_real_first.PHOTOS_AT_ONCE)

    def test_the_wait_of_24_photos_is_a_few_rounds_not_24(self):
        def download(meta, dest):
            time.sleep(0.05)
            dest.write_bytes(b"x")
            return True

        start = time.monotonic()
        self.download_all(24, download)
        self.assertLess(time.monotonic() - start, 0.05 * 24 / 2)


class PhotoReadsAreCappedForTheWholeProcess(unittest.TestCase):
    def test_cards_downloading_together_never_open_more_reads_than_the_cap(self):
        lock, state = threading.Lock(), {"now": 0, "peak": 0}

        def read(url, limit):
            with lock:
                state["now"] += 1
                state["peak"] = max(state["peak"], state["now"])
            time.sleep(0.02)
            with lock:
                state["now"] -= 1
            return None

        threads = [threading.Thread(target=google_images._gravou_a_foto, args=("http://x/%d" % i, Path("unused"))) for i in range(40)]
        with mock.patch.object(google_images, "_ler", read):
            for thread in threads:
                thread.start()
            for thread in threads:
                thread.join()
        self.assertGreater(state["peak"], 1)
        self.assertLessEqual(state["peak"], google_images.PHOTO_READS_AT_ONCE)


if __name__ == "__main__":
    unittest.main()
