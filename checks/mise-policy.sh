# shellcheck shell=sh
# Repository policy for mise configs. repo-checks embeds this file into the
# `mise-policy` step with read(); hk passes the matched config files as "$@".
# Rules and their reasons: docs/adr/0003-mise-policy.md in risu729/repo-checks.

rules="https://github.com/risu729/repo-checks/blob/main/docs/adr/0003-mise-policy.md"
base="linux-arm64 linux-arm64-musl linux-x64 linux-x64-musl macos-arm64"
with_windows="${base} windows-x64"
failed=0

fail() {
	printf '%s: %s\n' "$1" "$2" >&2
	failed=1
}

# Prints a table of the file as TOML (string values keep their quotes), or
# nothing when the key is absent. Returns 2 when mise fails for another reason.
get() {
	err=$(mktemp)
	if out=$(mise config get --file "$1" "$2" 2>"${err}"); then
		rm -f "${err}"
		printf '%s\n' "${out}"
		return 0
	fi
	if grep -q "Key not found" "${err}"; then
		rm -f "${err}"
		return 0
	fi
	cat "${err}" >&2
	rm -f "${err}"
	return 2
}

# The value of a top-level key of a printed table, before any sub-table.
# Values go through ENVIRON: BSD awk rejects a newline in a -v value.
value() {
	TABLE=$1 KEY=$2 awk 'BEGIN {
		table = ENVIRON["TABLE"]
		key = ENVIRON["KEY"]
		n = split(table, lines, "\n")
		for (i = 1; i <= n && lines[i] !~ /^\[/; i++) {
			if (index(lines[i], key " = ") == 1) {
				print substr(lines[i], length(key) + 4)
				exit
			}
		}
	}'
}

# ["b", "a"] or "b, a" or "b a" -> "a b"
normalize() {
	LIST=$1 awk 'BEGIN {
		list = ENVIRON["LIST"]
		gsub(/\[/, " ", list)
		gsub(/\]/, " ", list)
		gsub(/"/, " ", list)
		gsub(/,/, " ", list)
		n = split(list, items, " ")
		for (i = 2; i <= n; i++) {
			item = items[i]
			for (j = i - 1; j > 0 && items[j] > item; j--) items[j + 1] = items[j]
			items[j + 1] = item
		}
		for (i = 1; i <= n; i++) printf "%s%s", (i > 1 ? " " : ""), items[i]
	}'
}

for file in "$@"; do
	includes=$(get "${file}" task_config.includes) || exit 2
	if [ -n "${includes}" ]; then
		fail "${file}" "remove [task_config] includes (even an empty list); put TOML tasks in mise.toml [tasks] and file tasks in mise-tasks/"
	fi

	settings=$(get "${file}" settings) || exit 2
	lockfile=$(value "${settings}" lockfile)
	platforms=$(value "${settings}" lockfile_platforms)

	if [ "${file}" != mise.toml ]; then
		# Only the root mise.toml decides these; another file could override it.
		[ -z "${lockfile}" ] || [ "${lockfile}" = true ] ||
			fail "${file}" "remove lockfile; the root mise.toml sets lockfile = true"
		[ -z "${platforms}" ] ||
			fail "${file}" "remove lockfile_platforms; set it in the root mise.toml only"
		continue
	fi

	[ "${lockfile}" = true ] || fail "${file}" "set [settings] lockfile = true (a boolean)"

	case ${platforms} in
	\[*) ;;
	*)
		fail "${file}" "set [settings] lockfile_platforms to an array"
		continue
		;;
	esac
	# A repository that opted out of the shared list keeps its own list, with its
	# reason, in mise.toml; the step env only names the skipped rule.
	case " ${HK_CONFIG_MISE_POLICY_SKIP:-} " in
	*" lockfile_platforms "*) continue ;;
	*) ;;
	esac
	platforms=$(normalize "${platforms}")
	if [ "${platforms}" != "${base}" ] && [ "${platforms}" != "${with_windows}" ]; then
		fail "${file}" "set lockfile_platforms to [${base}], adding windows-x64 only if the repository needs Windows (got: [${platforms}])"
	fi
done

if [ "${failed}" -ne 0 ]; then
	echo "See ${rules}" >&2
	exit 1
fi
