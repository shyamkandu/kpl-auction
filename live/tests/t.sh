#!/bin/sh
# Compact node test output: totals and failures only.
node --test --test-force-exit --test-reporter=tap "$@" 2>&1 | awk '/^# Subtest/{next} /^not ok/{p=1;print;next} /^ok/{p=0;next} /^# (tests|pass|fail|skipped)/{print;next} p&&n<60{print;n++}'
