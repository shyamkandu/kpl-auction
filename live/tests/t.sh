#!/bin/sh
# Compact node test output: totals and failures only. No --test-force-exit: it cuts the report short and can hide a failure.
timeout 240 node --test --test-reporter=tap "$@" 2>&1 | awk '/^# Subtest/{next} /^not ok/{p=1;print;next} /^ok/{p=0;next} /^# (tests|pass|fail|cancelled|skipped)/{print;next} p&&n<60{print;n++}'
