# The Envio runs the independent requests of one Card together

The Envio makes Cards one at a time and keeps doing so: each Card is one request to the model (ADR 0048), the text is asked one request at a time (ADR 0055), and the cap is checked before each Card. What goes together is only what is independent **inside one Card**, and only the free Openverse requests of the photo-first image:

- the searches of the Card's queries go out in rounds as large as the sequential order would have needed if every page came back full (24 photos / 8 per page = 3), so it never asks Openverse for more than before;
- the candidate photos download up to 6 at a time per Card, and at most 8 at a time in the whole process (`google_images.PHOTO_READS_AT_ONCE`), keeping the order in which they were collected, so the judge sees the same photos in the same order;
- those threads are daemon threads, so a download that hangs never holds Anki open when the person closes it, and at most 4 photos are decoded at a time in the whole process (`google_images.PHOTO_DECODES_AT_ONCE`), because a decoded photo takes far more memory than the file (#1184); a cap of 2 saved more memory but made a Card with large photos take about twice as long;
- a decode in progress does hold the closing, for at most 10 s (`google_images.LONGEST_WAIT_FOR_THE_DECODES`), and no other one starts: ending Python in the middle of a Qt decode crashes the process;
- the temporary folders of the images (`google_images.image_folder`) are removed by that same closing step, after the decodes, and renamed first so no thread can write into one while it is being removed. `TemporaryDirectory` removed them at exit while the Envio threads still wrote there; the removal failed with "directory not empty", and Anki, which sets `sys.excepthook = None` when it closes, showed only a `weakref.finalize` traceback (#1255);
- the TLS context of the OpenAI and Openverse requests is built once (it was rebuilt, ~41 ms of CPU, at every request).

The number of paid requests per Card does not change (one text, the voice, one judge), so the cost does not either.

**What was measured and left out.** Writing the text of the next Card while the media of this one is made would hide the text (~3 s of ~11 s), but it moves the cap check to before the media cost of the previous Card is known, and makes the plan-limit wait (ADR 0055) and the `generate_cards` / `generate_audio` stages be changed from two threads. The two voices in parallel would save under 1 s and ask the reserve voice (paid) even when the first one fails. Neither is done; they are the next step if the time still matters.

**The vendor Batch API** (50% cheaper, answer within 24 h) does not fit: the Envio is interactive, the person watches the Cards arrive. It is not used.
