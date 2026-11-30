# The e2e suite is sliced by the measured duration of each spec

In CI the e2e suite is cut into slices that are lists of specs, built from the real duration of each one (`scripts/ci/fatias-e2e.json`), instead of using the `--shard=N/8` of Playwright. The shard splits by the number of tests, and a test takes from 0.9 to 9 seconds, so one slice took 9 minutes while another took 3; the CI waits for the slowest. The price is a file of durations that has to be redone when specs change a lot.

The duration of a spec depends on how many Chromiums share the runner, so the file holds two measures: `duracoes` (the PR CI, 2 workers) and `duracoesNoturna` (the Noturna, 1 worker, the one that has the 7-minute ceiling). Slicing the Noturna with the PR's measure left its slices from 4 to 7.5 minutes (issue #937). The Noturna also has 10 slices instead of 8: the suite is about 47.5 minutes of tests on 1 worker, so 8 slices average 6 minutes against a 7-minute ceiling that stays.
