#!/bin/sh
# Launcher contract: for any `hook` subcommand bin/tulpar never exits 2 (a stale binary must not
# deny a tool call); stdout/stderr pass through; every other invocation keeps the binary's code.
# Run: sh tests/launcher.test.sh

root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/launcher-test.XXXXXX") || exit 1
trap 'rm -rf "$tmp"' EXIT
fail=0

# A fake binary: prints its args on stdout, a note on stderr, exits with $FAKE_RC.
cat > "$tmp/fake" <<'FAKE'
#!/bin/sh
echo "out:$*"
echo "err:note" >&2
exit "${FAKE_RC:-0}"
FAKE
chmod +x "$tmp/fake"

check() { # name expected_rc expected_out rc out
    if [ "$4" != "$2" ] || [ "$5" != "$3" ]; then
        echo "FAIL $1: rc=$4 (want $2) out=[$5] (want [$3])"
        fail=1
    else
        echo "ok   $1"
    fi
}

run() { # rc args...
    rc="$1"
    shift
    out=$(FAKE_RC="$rc" TULPAR_BIN="$tmp/fake" "$root/bin/tulpar" "$@" 2>"$tmp/err" </dev/null)
    code=$?
}

run 2 hook handback
check "hook: exit 2 becomes 1" 1 "out:hook handback" "$code" "$out"
grep -q "err:note" "$tmp/err" || { echo "FAIL hook: stderr lost"; fail=1; }

run 0 hook handback
check "hook: exit 0 stays 0" 0 "out:hook handback" "$code" "$out"

run 1 hook subagent-stop
check "hook: exit 1 stays 1" 1 "out:hook subagent-stop" "$code" "$out"

run 7 hook session-start
check "hook: exit 7 stays 7" 7 "out:hook session-start" "$code" "$out"

run 2 sefer list
check "non-hook: exit 2 is kept" 2 "out:sefer list" "$code" "$out"

[ "$fail" -eq 0 ] && echo "launcher: all ok"
exit "$fail"
