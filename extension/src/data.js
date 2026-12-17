// Completion data, one entry per language.
//
// `types` describes classes and what you can call on them:
//     @Name<Params> index=<type of x[i]> iter=<type when looped over>
//     member; member(args) ReturnType; ...
// `statics` uses the same layout for things reached through a name (Math.max).
// `globals` is a plain member list.
//
// In return types, $1 is the type of the first argument and *1 is the type of
// the first argument's elements.
(function () {
  'use strict';

  const ns = (globalThis.__lcAutocomplete = globalThis.__lcAutocomplete || {});

  const words = (s) => s.trim().split(/\s+/);
  const C_COMMENTS = { line: ['//'], block: ['/*', '*/'] };

  // ------------------------------------------------------------------ Python
  const python = {
    family: 'python',
    line: ['#'], quotes: `"'`, triple: true,
    str: 'str', num: 'int', float: 'float', array: 'list',
    aliases: {
      List: 'list', Dict: 'dict', Set: 'set', Tuple: 'tuple', Deque: 'deque',
      DefaultDict: 'defaultdict', FrozenSet: 'frozenset', Iterable: 'iterable', Iterator: 'iterable',
    },
    common: ['list', 'str', 'dict', 'set', 'deque'],
    // Modules to import from that aren't in `statics`.
    modules: {
      typing: words('List Dict Set Tuple Optional Deque DefaultDict FrozenSet Iterable Iterator Union Any Callable'),
      sortedcontainers: words('SortedList SortedDict SortedSet'),
    },
    keywords: words(`and as assert async await break class continue def del elif else except False finally for from
      global if import in is lambda None nonlocal not or pass raise return True try while with yield self`),
    types: `
@list<T> index=T iter=T
append(value) None; pop(index) T; extend(iterable) None; insert(index, value) None; remove(value) None; sort(key, reverse) None; reverse() None; index(value) int; count(value) int; copy() list<T>; clear() None
@str index=str iter=str
split(sep) list<str>; join(iterable) str; strip(chars) str; lstrip(chars) str; rstrip(chars) str; lower() str; upper() str; replace(old, new) str; find(sub) int; rfind(sub) int; index(sub) int; count(sub) int; startswith(prefix) bool; endswith(suffix) bool; isalpha() bool; isdigit() bool; isalnum() bool; isnumeric() bool; islower() bool; isupper() bool; isspace() bool; title() str; capitalize() str; swapcase() str; zfill(width) str; ljust(width, fill) str; rjust(width, fill) str; center(width, fill) str; partition(sep) tuple<str,str,str>; rpartition(sep) tuple<str,str,str>; splitlines() list<str>; removeprefix(prefix) str; removesuffix(suffix) str; translate(table) str; format(args) str; encode() bytes
@dict<K,V> index=V iter=K
get(key, default) V; items() iterable<tuple<K,V>>; keys() iterable<K>; values() iterable<V>; pop(key, default) V; popitem() tuple<K,V>; setdefault(key, default) V; update(other) None; copy() dict<K,V>; clear() None
@defaultdict<K,V> index=V iter=K
get(key, default) V; items() iterable<tuple<K,V>>; keys() iterable<K>; values() iterable<V>; pop(key, default) V; popitem() tuple<K,V>; setdefault(key, default) V; update(other) None; copy() defaultdict<K,V>; clear() None; default_factory
@OrderedDict<K,V> index=V iter=K
move_to_end(key, last) None; popitem(last) tuple<K,V>; get(key, default) V; items() iterable<tuple<K,V>>; keys() iterable<K>; values() iterable<V>; pop(key, default) V; setdefault(key, default) V; update(other) None; copy() OrderedDict<K,V>; clear() None
@Counter<K> index=int iter=K
most_common(n) list<tuple<K,int>>; elements() iterable<K>; subtract(other) None; total() int; get(key, default) int; items() iterable<tuple<K,int>>; keys() iterable<K>; values() iterable<int>; pop(key, default) int; update(other) None; copy() Counter<K>; clear() None
@set<T> iter=T
add(value) None; remove(value) None; discard(value) None; pop() T; union(other) set<T>; intersection(other) set<T>; difference(other) set<T>; symmetric_difference(other) set<T>; issubset(other) bool; issuperset(other) bool; isdisjoint(other) bool; update(other) None; copy() set<T>; clear() None
@frozenset<T> iter=T
union(other) frozenset<T>; intersection(other) frozenset<T>; difference(other) frozenset<T>; issubset(other) bool; issuperset(other) bool; isdisjoint(other) bool
@deque<T> index=T iter=T
append(value) None; appendleft(value) None; pop() T; popleft() T; extend(iterable) None; extendleft(iterable) None; rotate(n) None; insert(index, value) None; remove(value) None; index(value) int; count(value) int; reverse() None; copy() deque<T>; clear() None; maxlen int
@tuple<T> index=T iter=T
index(value) int; count(value) int
@iterable<T> iter=T
@range index=int iter=int
@SortedList<T> index=T iter=T
add(value) None; remove(value) None; discard(value) None; pop(index) T; bisect_left(value) int; bisect_right(value) int; count(value) int; index(value) int; update(iterable) None; irange(minimum, maximum) iterable<T>; clear() None
@SortedDict<K,V> index=V iter=K
peekitem(index) tuple<K,V>; popitem(index) tuple<K,V>; bisect_left(key) int; bisect_right(key) int; get(key, default) V; items() iterable<tuple<K,V>>; keys() iterable<K>; values() iterable<V>; pop(key, default) V; setdefault(key, default) V; update(other) None; clear() None
@ListNode
val int; next ListNode
@TreeNode
val int; left TreeNode; right TreeNode
@Node
val int; next Node; random Node; left Node; right Node; neighbors list<Node>; children list<Node>`,
    statics: `
@math
inf float; pi float; e float; gcd(a, b) int; lcm(a, b) int; sqrt(x) float; isqrt(n) int; ceil(x) int; floor(x) int; log(x, base) float; log2(x) float; log10(x) float; pow(x, y) float; comb(n, k) int; perm(n, k) int; factorial(n) int; prod(iterable) int; dist(p, q) float; hypot(x, y) float
@heapq
heappush(heap, item) None; heappop(heap) *1; heapify(heap) None; heappushpop(heap, item) *1; heapreplace(heap, item) *1; nlargest(n, iterable) list<*2>; nsmallest(n, iterable) list<*2>; merge(iterables) iterable<*1>
@bisect
bisect_left(a, x) int; bisect_right(a, x) int; bisect(a, x) int; insort(a, x) None; insort_left(a, x) None; insort_right(a, x) None
@collections
deque(iterable) deque<*1>; Counter(iterable) Counter<*1>; defaultdict(factory) defaultdict; OrderedDict() OrderedDict; namedtuple(name, fields)
@itertools
accumulate(iterable) iterable<*1>; combinations(iterable, r) iterable<tuple<*1>>; combinations_with_replacement(iterable, r) iterable<tuple<*1>>; permutations(iterable, r) iterable<tuple<*1>>; product(a, b) iterable<tuple<*1,*2>>; chain(a, b) iterable<*1>; groupby(iterable, key) iterable<tuple<*1,iterable<*1>>>; pairwise(iterable) iterable<tuple<*1,*1>>; count(start) iterable<int>; cycle(iterable) iterable<*1>; repeat(value, times) iterable<$1>; islice(iterable, stop) iterable<*1>; zip_longest(a, b) iterable<tuple<*1,*2>>; takewhile(pred, iterable) iterable<*2>; dropwhile(pred, iterable) iterable<*2>
@functools
cache; lru_cache(maxsize); cmp_to_key(func); reduce(func, iterable, initial)
@string
ascii_lowercase str; ascii_uppercase str; ascii_letters str; digits str; punctuation str; whitespace str
@random
random() float; randint(a, b) int; randrange(stop) int; choice(seq) *1; shuffle(seq) None; sample(population, k) list<*1>; uniform(a, b) float
@operator
itemgetter(index); attrgetter(name); add(a, b) $1; mul(a, b) $1; xor(a, b) $1
@str
maketrans(x, y) dict; join(iterable) str
@dict
fromkeys(iterable, value) dict<*1,$2>
@int
from_bytes(bytes, order) int
@sys
maxsize int; setrecursionlimit(limit) None`,
    globals: `len(obj) int; range(stop) range; enumerate(iterable) iterable<tuple<int,*1>>; zip(a, b) iterable<tuple<*1,*2>>; sorted(iterable) list<*1>; reversed(seq) iterable<*1>; min(a, b); max(a, b); sum(iterable) *1; abs(x) $1; map(func, iterable); filter(func, iterable) iterable<*2>; any(iterable) bool; all(iterable) bool; ord(char) int; chr(code) str; divmod(a, b) tuple<int,int>; pow(base, exp, mod) int; round(x) int; int(x) int; float(x) float; bool(x) bool; str(x) str; bin(x) str; hex(x) str; list(iterable) list<*1>; set(iterable) set<*1>; dict(iterable) dict; tuple(iterable) tuple<*1>; frozenset(iterable) frozenset<*1>; isinstance(obj, cls) bool; hash(obj) int; iter(iterable) iterable<*1>; next(iterator) *1; print(value) None; super();
deque(iterable) deque<*1>; Counter(iterable) Counter<*1>; defaultdict(factory) defaultdict; OrderedDict() OrderedDict; SortedList(iterable) SortedList<*1>; SortedDict() SortedDict; heappush(heap, item) None; heappop(heap) *1; heapify(heap) None; heappushpop(heap, item) *1; heapreplace(heap, item) *1; nlargest(n, iterable) list<*2>; nsmallest(n, iterable) list<*2>; bisect_left(a, x) int; bisect_right(a, x) int; insort(a, x) None; accumulate(iterable) iterable<*1>; combinations(iterable, r) iterable<tuple<*1>>; permutations(iterable, r) iterable<tuple<*1>>; product(a, b) iterable<tuple<*1,*2>>; groupby(iterable, key) iterable<tuple<*1,iterable<*1>>>; pairwise(iterable) iterable<tuple<*1,*1>>; gcd(a, b) int; lcm(a, b) int; sqrt(x) float; ceil(x) int; floor(x) int; inf float; cache; lru_cache(maxsize); cmp_to_key(func); reduce(func, iterable, initial); ascii_lowercase str`,
    snippets: {
      fori: ['for i in range(n)', 'for ${1:i} in range(${2:n}):\n\t$0'],
      forin: ['for x in iterable', 'for ${1:x} in ${2:nums}:\n\t$0'],
      forenum: ['for i, x in enumerate(...)', 'for ${1:i}, ${2:x} in enumerate(${3:nums}):\n\t$0'],
      ifelse: ['if / else', 'if ${1:condition}:\n\t$2\nelse:\n\t$0'],
      whileloop: ['while condition', 'while ${1:condition}:\n\t$0'],
      defself: ['def method(self, ...)', 'def ${1:name}(self, ${2:args}):\n\t$0'],
      grid: ['m x n grid', '${1:grid} = [[${2:0}] * ${3:n} for _ in range(${4:m})]$0'],
    },
  };

  // --------------------------------------------------------------------- C++
  const CPP_SEQ = 'begin() iterator<T>; end() iterator<T>; rbegin() iterator<T>; rend() iterator<T>; size() int; empty() bool; clear() void';
  const CPP_MAP = 'find(key) iterator<pair<K,V>>; count(key) int; contains(key) bool; insert(pair); emplace(key, value); try_emplace(key, args); insert_or_assign(key, value); erase(key); at(key) V; begin() iterator<pair<K,V>>; end() iterator<pair<K,V>>; size() int; empty() bool; clear() void; swap(other) void';
  const CPP_SET = 'insert(value); emplace(value); erase(value); find(value) iterator<T>; count(value) int; contains(value) bool; begin() iterator<T>; end() iterator<T>; size() int; empty() bool; clear() void; swap(other) void';
  const cpp = {
    family: 'c', ...C_COMMENTS, quotes: `"'`, arrows: true,
    str: 'string', char: 'char', num: 'int', float: 'double', array: 'c_array',
    primitives: words(`int long short char bool float double void unsigned signed size_t ssize_t int8_t int16_t int32_t
      int64_t uint8_t uint16_t uint32_t uint64_t ll ull`),
    common: ['vector', 'string', 'unordered_map', 'unordered_set', 'queue', 'stack', 'pair'],
    keywords: words(`alignas auto bool break case catch char class const constexpr continue default delete do double
      else enum explicit extern false float for friend goto if inline int long namespace new noexcept nullptr operator
      override private protected public return short signed sizeof static static_cast struct switch template this throw
      true try typedef typename union unsigned using virtual void volatile while size_t int64_t uint32_t uint64_t`),
    types: `
@vector<T> index=T iter=T
push_back(value) void; emplace_back(args) T; pop_back() void; back() T; front() T; ${CPP_SEQ}; insert(pos, value) iterator<T>; erase(pos) iterator<T>; resize(n) void; reserve(n) void; assign(n, value) void; at(i) T; data() T*; capacity() int; swap(other) void
@string index=char iter=char
substr(pos, len) string; find(str) int; rfind(str) int; push_back(c) void; pop_back() void; back() char; front() char; size() int; length() int; empty() bool; clear() void; append(str) string; insert(pos, str) string; erase(pos, len) string; replace(pos, len, str) string; compare(str) int; find_first_of(chars) int; find_last_of(chars) int; find_first_not_of(chars) int; find_last_not_of(chars) int; starts_with(prefix) bool; ends_with(suffix) bool; c_str(); at(i) char; resize(n) void; reserve(n) void; begin() iterator<char>; end() iterator<char>; rbegin() iterator<char>; rend() iterator<char>
@string_view index=char iter=char
substr(pos, len) string_view; find(str) int; size() int; length() int; empty() bool; back() char; front() char; remove_prefix(n) void; remove_suffix(n) void; starts_with(prefix) bool; ends_with(suffix) bool
@unordered_map<K,V> index=V iter=pair<K,V>
${CPP_MAP}; reserve(n) void
@map<K,V> index=V iter=pair<K,V>
${CPP_MAP}; lower_bound(key) iterator<pair<K,V>>; upper_bound(key) iterator<pair<K,V>>; rbegin() iterator<pair<K,V>>; rend() iterator<pair<K,V>>
@multimap<K,V> iter=pair<K,V>
insert(pair); emplace(key, value); erase(key); find(key) iterator<pair<K,V>>; count(key) int; equal_range(key); lower_bound(key) iterator<pair<K,V>>; upper_bound(key) iterator<pair<K,V>>; begin() iterator<pair<K,V>>; end() iterator<pair<K,V>>; size() int; empty() bool; clear() void
@unordered_set<T> iter=T
${CPP_SET}; reserve(n) void
@unordered_multiset<T> iter=T
${CPP_SET}
@set<T> iter=T
${CPP_SET}; lower_bound(value) iterator<T>; upper_bound(value) iterator<T>; rbegin() iterator<T>; rend() iterator<T>
@multiset<T> iter=T
${CPP_SET}; lower_bound(value) iterator<T>; upper_bound(value) iterator<T>; equal_range(value); extract(value); rbegin() iterator<T>; rend() iterator<T>
@queue<T>
push(value) void; pop() void; front() T; back() T; emplace(args) void; size() int; empty() bool; swap(other) void
@stack<T>
push(value) void; pop() void; top() T; emplace(args) void; size() int; empty() bool; swap(other) void
@priority_queue<T>
push(value) void; pop() void; top() T; emplace(args) void; size() int; empty() bool; swap(other) void
@deque<T> index=T iter=T
push_back(value) void; push_front(value) void; pop_back() void; pop_front() void; back() T; front() T; emplace_back(args) T; emplace_front(args) T; ${CPP_SEQ}; insert(pos, value) iterator<T>; erase(pos) iterator<T>; resize(n) void; at(i) T
@list<T> iter=T
push_back(value) void; push_front(value) void; pop_back() void; pop_front() void; back() T; front() T; emplace_back(args) T; emplace_front(args) T; ${CPP_SEQ}; insert(pos, value) iterator<T>; erase(pos) iterator<T>; splice(pos, other, it) void; remove(value) void; reverse() void; sort() void; unique() void; merge(other) void
@array<T> index=T iter=T
${CPP_SEQ}; fill(value) void; back() T; front() T; at(i) T
@bitset<T> index=bool
set(pos) bitset<T>; reset(pos) bitset<T>; flip(pos) bitset<T>; test(pos) bool; count() int; any() bool; none() bool; all() bool; size() int; to_string() string; to_ulong() long; to_ullong() long
@pair<A,B>
first A; second B; swap(other) void
@tuple<A,B>
@optional<T>
has_value() bool; value() T; value_or(default) T; reset() void
@function<T>
@iterator<T>
@c_array<T> index=T iter=T
@unique_ptr<T>
get() T*; reset(ptr) void; release() T*
@shared_ptr<T>
get() T*; reset(ptr) void; use_count() int
@stringstream
str() string; clear() void; eof() bool; good() bool
@istringstream
str() string; clear() void; eof() bool; good() bool
@ostringstream
str() string; clear() void
@mutex
lock() void; unlock() void; try_lock() bool
@condition_variable
wait(lock, pred) void; notify_one() void; notify_all() void
@ListNode
val int; next ListNode*
@TreeNode
val int; left TreeNode*; right TreeNode*
@Node
val int; next Node*; random Node*; left Node*; right Node*; neighbors vector<Node*>; children vector<Node*>`,
    statics: `
@string
npos int
@chrono
steady_clock; high_resolution_clock; milliseconds(n)`,
    globals: `sort(first, last) void; stable_sort(first, last) void; partial_sort(first, middle, last) void; nth_element(first, nth, last) void; reverse(first, last) void; rotate(first, middle, last) $1; unique(first, last) $1; fill(first, last, value) void; iota(first, last, value) void; copy(first, last, out) void; swap(a, b) void; max(a, b) $1; min(a, b) $1; minmax(a, b) pair<$1,$1>; clamp(v, lo, hi) $1; abs(x) $1; accumulate(first, last, init) $3; partial_sum(first, last, out) void; max_element(first, last) $1; min_element(first, last) $1; lower_bound(first, last, value) $1; upper_bound(first, last, value) $1; binary_search(first, last, value) bool; equal_range(first, last, value); find(first, last, value) $1; find_if(first, last, pred) $1; count(first, last, value) int; count_if(first, last, pred) int; all_of(first, last, pred) bool; any_of(first, last, pred) bool; none_of(first, last, pred) bool; next_permutation(first, last) bool; prev_permutation(first, last) bool; make_heap(first, last) void; push_heap(first, last) void; pop_heap(first, last) void; transform(first, last, out, op) void; remove(first, last, value) $1; remove_if(first, last, pred) $1; distance(first, last) int; advance(it, n) void; next(it) $1; prev(it) $1; gcd(a, b) int; lcm(a, b) int; pow(x, y) double; sqrt(x) double; cbrt(x) double; floor(x) double; ceil(x) double; round(x) double; log(x) double; log2(x) double; to_string(value) string; stoi(str) int; stol(str) long; stoll(str) long; stod(str) double; isalpha(c) bool; isdigit(c) bool; isalnum(c) bool; islower(c) bool; isupper(c) bool; isspace(c) bool; tolower(c) char; toupper(c) char; make_pair(a, b) pair<$1,$2>; make_tuple(a, b) tuple<$1,$2>; tie(a, b); move(x) $1; make_unique(args); make_shared(args); getline(stream, str); ref(x) $1; back_inserter(container); memset(ptr, value, size) void; printf(format, args) int; cout; cin; endl; greater; less; numeric_limits; INT_MAX int; INT_MIN int; LLONG_MAX long; LLONG_MIN long; DBL_MAX double; __builtin_popcount(x) int; __builtin_popcountll(x) int; __builtin_clz(x) int; __builtin_ctz(x) int; __gcd(a, b) int`,
    snippets: {
      fori: ['for (int i = 0; i < n; i++)', 'for (int ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}'],
      forr: ['reverse for loop', 'for (int ${1:i} = ${2:n} - 1; $1 >= 0; $1--) {\n\t$0\n}'],
      foreach: ['for (auto& x : container)', 'for (auto& ${1:x} : ${2:nums}) {\n\t$0\n}'],
      ifelse: ['if / else', 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}'],
      whileloop: ['while (condition)', 'while (${1:condition}) {\n\t$0\n}'],
      all: ['x.begin(), x.end()', '${1:nums}.begin(), $1.end()$0'],
      lambda: ['[&](...) { ... }', '[&](${1:args}) {\n\t$0\n}'],
      minheap: ['min-heap priority_queue', 'priority_queue<${1:int}, vector<$1>, greater<$1>> ${2:pq};$0'],
      grid: ['m x n grid', 'vector<vector<${1:int}>> ${2:grid}(${3:m}, vector<$1>(${4:n}, ${5:0}));$0'],
    },
  };

  // -------------------------------------------------------------------- Java
  const J_COLL = 'size() int; isEmpty() boolean; contains(o) boolean; remove(o) boolean; clear() void; addAll(c) boolean; removeAll(c) boolean; retainAll(c) boolean; containsAll(c) boolean; iterator() Iterator<T>; stream() Stream<T>; toArray(a) T[]; forEach(action) void; removeIf(filter) boolean';
  const J_LIST = `get(index) T; add(e) boolean; set(index, e) T; ${J_COLL}; indexOf(o) int; lastIndexOf(o) int; sort(comparator) void; subList(from, to) List<T>; getFirst() T; getLast() T; removeFirst() T; removeLast() T; addFirst(e) void; addLast(e) void; reversed() List<T>`;
  const J_QUEUE = `offer(e) boolean; poll() T; peek() T; add(e) boolean; element() T; ${J_COLL}`;
  const J_DEQUE = `push(e) void; pop() T; ${J_QUEUE}; offerFirst(e) boolean; offerLast(e) boolean; pollFirst() T; pollLast() T; peekFirst() T; peekLast() T; addFirst(e) void; addLast(e) void; removeFirst() T; removeLast() T; getFirst() T; getLast() T; descendingIterator() Iterator<T>`;
  const J_MAP = 'get(key) V; put(key, value) V; containsKey(key) boolean; containsValue(value) boolean; getOrDefault(key, default) V; putIfAbsent(key, value) V; computeIfAbsent(key, k -> value) V; computeIfPresent(key, fn) V; compute(key, fn) V; merge(key, value, fn) V; remove(key) V; entrySet() Set<Entry<K,V>>; keySet() Set<K>; values() Collection<V>; size() int; isEmpty() boolean; clear() void; putAll(map) void; forEach(action) void; replaceAll(fn) void';
  const J_SORTED_MAP = 'firstKey() K; lastKey() K; floorKey(key) K; ceilingKey(key) K; lowerKey(key) K; higherKey(key) K; firstEntry() Entry<K,V>; lastEntry() Entry<K,V>; floorEntry(key) Entry<K,V>; ceilingEntry(key) Entry<K,V>; lowerEntry(key) Entry<K,V>; higherEntry(key) Entry<K,V>; pollFirstEntry() Entry<K,V>; pollLastEntry() Entry<K,V>; headMap(to) TreeMap<K,V>; tailMap(from) TreeMap<K,V>; subMap(from, to) TreeMap<K,V>; descendingMap() TreeMap<K,V>; descendingKeySet() TreeSet<K>';
  const J_SB = 'append(x) $SELF; insert(offset, x) $SELF; reverse() $SELF; toString() String; length() int; charAt(index) char; setCharAt(index, c) void; deleteCharAt(index) $SELF; delete(start, end) $SELF; setLength(n) void; indexOf(str) int; isEmpty() boolean; substring(start, end) String; replace(start, end, str) $SELF';
  const J_STREAM = 'filter(pred) $SELF; sorted() $SELF; distinct() $SELF; limit(n) $SELF; skip(n) $SELF; count() long; anyMatch(pred) boolean; allMatch(pred) boolean; noneMatch(pred) boolean; forEach(action) void; reduce(identity, op)';
  const java = {
    family: 'c', ...C_COMMENTS, quotes: `"'`,
    str: 'String', char: 'char', num: 'int', float: 'double', array: 'array',
    capitalTypes: true,
    primitives: words('int long short byte char boolean float double void'),
    // Can be named but not constructed, so left out after `new`.
    interfaces: words('List Map Set Queue Deque Collection Iterator Entry Stream IntStream array Comparator Optional'),
    common: ['List', 'Map', 'Set', 'Deque', 'String', 'StringBuilder', 'array'],
    keywords: words(`abstract assert boolean break byte case catch char class const continue default do double else enum
      extends false final finally float for if implements import instanceof int interface long native new null package
      private protected public record return short static super switch synchronized this throw throws true try var void
      volatile while`),
    types: `
@String index=char iter=char
charAt(index) char; length() int; substring(begin, end) String; equals(other) boolean; equalsIgnoreCase(other) boolean; indexOf(str) int; lastIndexOf(str) int; contains(str) boolean; toCharArray() char[]; split(regex) String[]; trim() String; strip() String; toLowerCase() String; toUpperCase() String; replace(old, new) String; replaceAll(regex, replacement) String; startsWith(prefix) boolean; endsWith(suffix) boolean; isEmpty() boolean; isBlank() boolean; compareTo(other) int; chars() IntStream; repeat(count) String; concat(str) String; matches(regex) boolean; hashCode() int
@StringBuilder
${J_SB}
@StringBuffer
${J_SB}
@array<T> index=T iter=T
length int; clone() T[]
@List<T> iter=T
${J_LIST}
@ArrayList<T> iter=T
${J_LIST}; ensureCapacity(n) void
@LinkedList<T> iter=T
${J_DEQUE}; get(index) T; set(index, e) T; indexOf(o) int
@Collection<T> iter=T
add(e) boolean; ${J_COLL}
@Set<T> iter=T
add(e) boolean; ${J_COLL}
@HashSet<T> iter=T
add(e) boolean; ${J_COLL}
@LinkedHashSet<T> iter=T
add(e) boolean; ${J_COLL}
@TreeSet<T> iter=T
add(e) boolean; first() T; last() T; floor(e) T; ceiling(e) T; lower(e) T; higher(e) T; pollFirst() T; pollLast() T; headSet(to) TreeSet<T>; tailSet(from) TreeSet<T>; subSet(from, to) TreeSet<T>; descendingSet() TreeSet<T>; ${J_COLL}
@Queue<T> iter=T
${J_QUEUE}
@PriorityQueue<T> iter=T
${J_QUEUE}
@Deque<T> iter=T
${J_DEQUE}
@ArrayDeque<T> iter=T
${J_DEQUE}
@Stack<T> iter=T
push(e) T; pop() T; peek() T; empty() boolean; search(o) int; get(index) T; add(e) boolean; ${J_COLL}
@Map<K,V>
${J_MAP}
@HashMap<K,V>
${J_MAP}
@LinkedHashMap<K,V>
${J_MAP}
@TreeMap<K,V>
${J_MAP}; ${J_SORTED_MAP}
@Entry<K,V>
getKey() K; getValue() V; setValue(value) V
@Iterator<T>
hasNext() boolean; next() T; remove() void
@Integer
intValue() int; equals(other) boolean; compareTo(other) int
@Long
longValue() long; intValue() int; equals(other) boolean; compareTo(other) int
@Character
charValue() char; equals(other) boolean; compareTo(other) int
@Stream<T> iter=T
${J_STREAM}; map(fn) Stream; mapToInt(fn) IntStream; flatMap(fn) Stream; collect(collector); toList() List<T>; toArray(generator) T[]; max(comparator) Optional<T>; min(comparator) Optional<T>; findFirst() Optional<T>
@IntStream
${J_STREAM}; map(fn) IntStream; mapToObj(fn) Stream; boxed() Stream<Integer>; sum() int; max() Optional; min() Optional; average(); toArray() int[]
@Optional<T>
get() T; isPresent() boolean; isEmpty() boolean; orElse(other) T; getAsInt() int
@Random
nextInt(bound) int; nextDouble() double; nextBoolean() boolean
@AtomicInteger
get() int; set(value) void; incrementAndGet() int; getAndIncrement() int; decrementAndGet() int; addAndGet(delta) int
@Semaphore
acquire() void; release() void; tryAcquire() boolean
@ListNode
val int; next ListNode
@TreeNode
val int; left TreeNode; right TreeNode
@Node
val int; next Node; random Node; left Node; right Node; neighbors List<Node>; children List<Node>`,
    statics: `
@Math
max(a, b) $1; min(a, b) $1; abs(a) $1; pow(a, b) double; sqrt(a) double; cbrt(a) double; floor(a) double; ceil(a) double; round(a) long; floorMod(a, b) int; floorDiv(a, b) int; log(a) double; log10(a) double; random() double; hypot(a, b) double; signum(a) double; PI double; E double
@Arrays
sort(a) void; fill(a, value) void; asList(a) List<$1>; stream(a) IntStream; toString(a) String; deepToString(a) String; equals(a, b) boolean; deepEquals(a, b) boolean; copyOf(a, length) $1; copyOfRange(a, from, to) $1; binarySearch(a, key) int; hashCode(a) int; setAll(a, fn) void
@Collections
sort(list) void; reverse(list) void; max(coll) *1; min(coll) *1; swap(list, i, j) void; reverseOrder() Comparator; emptyList() List; unmodifiableList(list) $1; singletonList(o) List<$1>; frequency(coll, o) int; nCopies(n, o) List<$2>; shuffle(list) void; addAll(coll, elements) boolean; binarySearch(list, key) int
@Integer
MAX_VALUE int; MIN_VALUE int; parseInt(s) int; valueOf(s) Integer; toString(i) String; compare(a, b) int; bitCount(i) int; toBinaryString(i) String; toHexString(i) String; max(a, b) int; min(a, b) int; sum(a, b) int; numberOfTrailingZeros(i) int; numberOfLeadingZeros(i) int; highestOneBit(i) int; reverse(i) int; signum(i) int
@Long
MAX_VALUE long; MIN_VALUE long; parseLong(s) long; valueOf(s) Long; toString(i) String; compare(a, b) int; bitCount(i) int; toBinaryString(i) String; max(a, b) long; min(a, b) long
@Double
MAX_VALUE double; MIN_VALUE double; POSITIVE_INFINITY double; NEGATIVE_INFINITY double; parseDouble(s) double; compare(a, b) int; isNaN(d) boolean
@Character
isLetter(c) boolean; isDigit(c) boolean; isLetterOrDigit(c) boolean; isAlphabetic(c) boolean; isUpperCase(c) boolean; isLowerCase(c) boolean; isWhitespace(c) boolean; toLowerCase(c) char; toUpperCase(c) char; getNumericValue(c) int; toString(c) String; valueOf(c) Character; compare(a, b) int
@Boolean
TRUE boolean; FALSE boolean; parseBoolean(s) boolean
@String
valueOf(x) String; join(delimiter, elements) String; format(format, args) String
@List
of(elements) List<$1>; copyOf(coll) List<*1>
@Set
of(elements) Set<$1>; copyOf(coll) Set<*1>
@Map
of(key, value) Map<$1,$2>; entry(key, value) Entry<$1,$2>
@Objects
equals(a, b) boolean; hash(values) int; requireNonNull(o) $1; isNull(o) boolean; nonNull(o) boolean
@Collectors
toList(); toSet(); toMap(keyFn, valueFn); joining(delimiter); groupingBy(classifier); counting(); summingInt(fn); partitioningBy(pred)
@Comparator
comparingInt(fn) Comparator; comparing(fn) Comparator; reverseOrder() Comparator; naturalOrder() Comparator
@IntStream
range(start, end) IntStream; rangeClosed(start, end) IntStream; of(values) IntStream
@Stream
of(values) Stream<$1>; iterate(seed, fn) Stream<$1>
@System
out PrintStream; arraycopy(src, srcPos, dest, destPos, length) void; currentTimeMillis() long; nanoTime() long`,
    globals: '',
    snippets: {
      fori: ['for (int i = 0; i < n; i++)', 'for (int ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}'],
      forr: ['reverse for loop', 'for (int ${1:i} = ${2:n} - 1; $1 >= 0; $1--) {\n\t$0\n}'],
      foreach: ['for (T x : iterable)', 'for (${1:int} ${2:x} : ${3:nums}) {\n\t$0\n}'],
      forentry: ['for each map entry', 'for (Map.Entry<${1:Integer}, ${2:Integer}> ${3:entry} : ${4:map}.entrySet()) {\n\t$0\n}'],
      ifelse: ['if / else', 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}'],
      whileloop: ['while (condition)', 'while (${1:condition}) {\n\t$0\n}'],
      sout: ['System.out.println()', 'System.out.println($1);$0'],
    },
  };
  java.types += '\n@PrintStream\nprintln(x) void; print(x) void; printf(format, args) void\n@Comparator\nreversed() Comparator; thenComparing(other) Comparator; compare(a, b) int';

  // -------------------------------------------------- JavaScript / TypeScript
  const JS_PQ = 'enqueue(value) $SELF; dequeue() T; front() T; back() T; isEmpty() boolean; size() number; toArray() T[]; clear() void';
  const javascript = {
    family: 'js', ...C_COMMENTS, quotes: '"\'`',
    str: 'string', num: 'number', float: 'number', array: 'Array',
    aliases: { String: 'string', Number: 'number', Boolean: 'boolean', character: 'string', integer: 'number' },
    common: ['Array', 'string', 'Map', 'Set'],
    keywords: words(`async await break case catch class const continue debugger default delete do else export extends
      false finally for function if import in instanceof let new null of return static super switch this throw true try
      typeof undefined var void while yield`),
    types: `
@Array<T> index=T iter=T
push(value) number; pop() T; shift() T; unshift(value) number; length number; map(fn) Array; filter(fn) T[]; reduce(fn, initial) $2; forEach(fn) void; sort(compare) T[]; reverse() T[]; slice(start, end) T[]; splice(start, count) T[]; indexOf(value) number; lastIndexOf(value) number; includes(value) boolean; find(fn) T; findIndex(fn) number; findLast(fn) T; findLastIndex(fn) number; some(fn) boolean; every(fn) boolean; join(separator) string; concat(other) T[]; fill(value) Array<$1>; flat(depth) T; flatMap(fn) Array; at(index) T; keys(); values(); entries(); reduceRight(fn, initial) $2; toSorted(compare) T[]; toReversed() T[]; with(index, value) T[]
@string index=string iter=string
length number; charAt(index) string; charCodeAt(index) number; codePointAt(index) number; slice(start, end) string; substring(start, end) string; split(separator) string[]; indexOf(str) number; lastIndexOf(str) number; includes(str) boolean; startsWith(str) boolean; endsWith(str) boolean; replace(search, replacement) string; replaceAll(search, replacement) string; toLowerCase() string; toUpperCase() string; trim() string; trimStart() string; trimEnd() string; padStart(length, fill) string; padEnd(length, fill) string; repeat(count) string; match(regex) string[]; matchAll(regex); at(index) string; concat(str) string; localeCompare(other) number
@number
toString(radix) string; toFixed(digits) string
@Map<K,V> iter=Pair<K,V>
get(key) V; set(key, value) Map<K,V>; has(key) boolean; delete(key) boolean; size number; keys() Iterable<K>; values() Iterable<V>; entries() Iterable<Pair<K,V>>; forEach(fn) void; clear() void
@Set<T> iter=T
add(value) Set<T>; has(value) boolean; delete(value) boolean; size number; values() Iterable<T>; keys() Iterable<T>; forEach(fn) void; clear() void; union(other) Set<T>; intersection(other) Set<T>; difference(other) Set<T>; isSubsetOf(other) boolean; isSupersetOf(other) boolean
@WeakMap<K,V>
get(key) V; set(key, value) WeakMap<K,V>; has(key) boolean; delete(key) boolean
@Iterable<T> iter=T
next()
@Pair<A,B>
@PriorityQueue<T> iter=T
${JS_PQ}
@MinPriorityQueue<T> iter=T
${JS_PQ}
@MaxPriorityQueue<T> iter=T
${JS_PQ}
@Queue<T> iter=T
enqueue(value) $SELF; push(value) $SELF; dequeue() T; pop() T; front() T; back() T; isEmpty() boolean; size() number; toArray() T[]; clear() void
@Deque<T> iter=T
pushBack(value) $SELF; pushFront(value) $SELF; popBack() T; popFront() T; front() T; back() T; isEmpty() boolean; size() number; toArray() T[]; clear() void
@Promise<T>
then(fn) Promise; catch(fn) Promise; finally(fn) Promise
@ListNode
val number; next ListNode
@TreeNode
val number; left TreeNode; right TreeNode
@Node
val number; next Node; random Node; left Node; right Node; neighbors Node[]; children Node[]
@_Node
val number; next Node; random Node; left Node; right Node; neighbors Node[]; children Node[]`,
    statics: `
@Math
max(a, b) number; min(a, b) number; floor(x) number; ceil(x) number; round(x) number; trunc(x) number; abs(x) number; pow(x, y) number; sqrt(x) number; cbrt(x) number; log(x) number; log2(x) number; log10(x) number; sign(x) number; random() number; hypot(x, y) number; clz32(x) number; PI number; E number
@Array
from(iterable) Array<*1>; isArray(value) boolean; of(elements) Array<$1>
@Object
keys(obj) string[]; values(obj) Array; entries(obj) Array; assign(target, source) $1; fromEntries(entries); freeze(obj) $1; create(proto); groupBy(items, fn)
@Number
MAX_SAFE_INTEGER number; MIN_SAFE_INTEGER number; MAX_VALUE number; MIN_VALUE number; POSITIVE_INFINITY number; NEGATIVE_INFINITY number; EPSILON number; isInteger(value) boolean; isNaN(value) boolean; isFinite(value) boolean; isSafeInteger(value) boolean; parseInt(str, radix) number; parseFloat(str) number
@String
fromCharCode(code) string; fromCodePoint(code) string
@JSON
stringify(value) string; parse(text)
@console
log(value) void; error(value) void; warn(value) void; table(value) void
@Promise
all(promises) Promise; race(promises) Promise; any(promises) Promise; allSettled(promises) Promise; resolve(value) Promise; reject(reason) Promise
@_
sortBy(coll, fn); groupBy(coll, fn); range(end); chunk(array, size); uniq(array) $1; cloneDeep(value) $1; sum(array) number; maxBy(array, fn) *1; minBy(array, fn) *1; zip(arrays); debounce(fn, wait); isEqual(a, b) boolean`,
    globals: `parseInt(str, radix) number; parseFloat(str) number; isNaN(value) boolean; Infinity number; NaN number; BigInt(value); Symbol(name); setTimeout(fn, ms); clearTimeout(id) void; setInterval(fn, ms); clearInterval(id) void; structuredClone(value) $1; String(value) string; Number(value) number; Boolean(value) boolean`,
    snippets: {
      fori: ['for (let i = 0; i < n; i++)', 'for (let ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}'],
      forr: ['reverse for loop', 'for (let ${1:i} = ${2:n} - 1; $1 >= 0; $1--) {\n\t$0\n}'],
      forof: ['for (const x of iterable)', 'for (const ${1:x} of ${2:nums}) {\n\t$0\n}'],
      ifelse: ['if / else', 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}'],
      whileloop: ['while (condition)', 'while (${1:condition}) {\n\t$0\n}'],
      arrow: ['const fn = (...) => { ... }', 'const ${1:fn} = (${2:args}) => {\n\t$0\n};'],
      grid: ['m x n grid', 'const ${1:grid} = Array.from({ length: ${2:m} }, () => new Array(${3:n}).fill(${4:0}));$0'],
      clog: ['console.log()', 'console.log($1);$0'],
    },
  };
  const typescript = {
    ...javascript,
    keywords: javascript.keywords.concat(words('any boolean enum implements interface keyof never number private protected public readonly string type unknown')),
  };

  // ------------------------------- Everything else: keywords + names in file
  const simple = (keywords, opts) => ({ family: 'words', ...C_COMMENTS, quotes: `"'`, keywords: words(keywords), ...opts });
  const C_FOR = {
    fori: ['for (int i = 0; i < n; i++)', 'for (int ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}'],
    ifelse: ['if / else', 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}'],
  };

  const languages = {
    python, cpp, java, javascript, typescript,
    c: simple(`auto bool break case char const continue default do double else enum extern false float for goto if inline
      int long NULL register return short signed sizeof static struct switch true typedef union unsigned void volatile
      while malloc calloc realloc free memset memcpy strlen strcmp strcpy strncpy qsort abs printf INT_MAX INT_MIN`,
      { snippets: C_FOR, arrows: true }),
    csharp: simple(`abstract as base bool break byte case catch char class const continue decimal default delegate do
      double else enum false finally float for foreach if in int interface internal is long namespace new null object out
      override params private protected public readonly ref return sealed static string struct switch this throw true try
      using var virtual void while yield Array Console Dictionary HashSet List Math PriorityQueue Queue SortedDictionary
      SortedSet Stack StringBuilder`, { snippets: C_FOR }),
    go: simple(`append bool break byte cap case chan close const continue copy default defer delete else error fallthrough
      false float64 for func go goto if import int int64 interface len make map max min new nil package panic range return
      rune select string struct switch true type uint var math sort strings strconv heap slices`, {
      quotes: '"\'`',
      snippets: {
        fori: ['for i := 0; i < n; i++', 'for ${1:i} := 0; $1 < ${2:n}; $1++ {\n\t$0\n}'],
        forr: ['for i, x := range xs', 'for ${1:i}, ${2:x} := range ${3:nums} {\n\t$0\n}'],
      },
    }),
    rust: simple(`as bool break char const continue crate else enum false fn for i32 i64 if impl in let loop match mod move
      mut None Option pub ref return Self self Some static str String struct trait true type u32 u64 u8 unsafe use usize
      Vec vec where while HashMap HashSet BTreeMap BTreeSet BinaryHeap VecDeque Rc RefCell Box`, {
      quotes: '"',
      snippets: { fori: ['for i in 0..n', 'for ${1:i} in 0..${2:n} {\n\t$0\n}'] },
    }),
    kotlin: simple(`abstract Array as Boolean break Char class companion continue data do Double else false for fun if in
      Int IntArray interface internal is List Long Map MutableList MutableMap null object open override private
      public return Set String super this throw true try typealias val var when while arrayOf listOf mapOf mutableListOf
      mutableMapOf mutableSetOf setOf ArrayDeque PriorityQueue until downTo step maxOf minOf println`, {
      snippets: { fori: ['for (i in 0 until n)', 'for (${1:i} in 0 until ${2:n}) {\n\t$0\n}'] },
    }),
    swift: simple(`Array as Bool break case catch Character class continue default defer Dictionary do Double else enum
      extension fallthrough false for func guard if import in init inout Int let nil private protocol public repeat return
      self Set static String struct super switch throw throws true try var where while abs max min print stride`, {
      quotes: '"',
      snippets: { fori: ['for i in 0..<n', 'for ${1:i} in 0..<${2:n} {\n\t$0\n}'] },
    }),
    ruby: simple(`alias and begin break case class def do else elsif end ensure false for if in loop module next nil not or
      puts raise redo rescue return self super then true unless until when while yield attr_accessor Hash Array`, {
      line: ['#'], block: null,
    }),
    php: simple(`abstract array as break case class const continue count default do echo else elseif extends false final for
      foreach function if implements instanceof interface isset max min new null private protected public return static
      strlen substr switch this throw true try unset use var while array_push array_pop array_shift array_key_exists
      in_array PHP_INT_MAX PHP_INT_MIN`, { line: ['//', '#'], arrows: true }),
    scala: simple(`abstract Array Boolean case catch class Char def do Double else extends false final finally for if implicit
      import Int lazy List Long Map match new null object Option override package private protected return sealed Seq Set
      String super this throw trait true try type until val var while with yield mutable`),
    dart: simple(`abstract as assert async await bool break case catch class const continue default do double dynamic else
      enum extends false final finally for if implements import in int is late List Map new null num Queue return Set static
      String super switch this throw true try var void while`, { snippets: C_FOR }),
    racket: simple(`define lambda let let* letrec cond if else begin set! for for/list for/fold in-range in-list when unless
      list cons car cdr null null? empty? first rest length append reverse map filter foldl foldr vector-ref vector-set!
      make-vector hash-ref hash-set! make-hash`, { line: [';'], block: null, quotes: '"' }),
    erlang: simple('after begin case catch end fun if let maybe of receive spec try when lists maps', { line: ['%'], block: null }),
    elixir: simple(`after alias case catch cond def defmodule defp do else end false fn for if import nil receive require
      rescue spec true try unless use when with Enum Map MapSet List String Integer`, { line: ['#'], block: null }),
    sql: simple(`SELECT FROM WHERE GROUP BY ORDER HAVING LIMIT OFFSET DISTINCT AS ON JOIN LEFT RIGHT INNER OUTER FULL CROSS
      UNION ALL AND OR NOT IN IS NULL EXISTS BETWEEN LIKE CASE WHEN THEN ELSE END ASC DESC WITH RECURSIVE OVER PARTITION
      ROWS RANGE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE COUNT SUM AVG MIN MAX ROUND COALESCE IFNULL IF CAST
      CONCAT SUBSTRING UPPER LOWER DATEDIFF DATE_ADD DATE_SUB DATE_FORMAT ROW_NUMBER RANK DENSE_RANK LAG LEAD MOD`,
      { line: ['--', '#'] }),
  };

  // Names the page might use for the same language.
  const ids = {
    python3: 'python', pythondata: 'python', 'c++': 'cpp', 'c#': 'csharp', golang: 'go', js: 'javascript', ts: 'typescript',
    mysql: 'sql', mssql: 'sql', pgsql: 'sql', postgresql: 'sql', oraclesql: 'sql', plsql: 'sql', scheme: 'racket',
  };

  ns.languages = languages;
  ns.languageFor = (id) => languages[id] || languages[ids[id]] || null;
})();
