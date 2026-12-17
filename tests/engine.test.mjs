// Run with: node --test tests/
// In each source, the last | is the cursor.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/src/data.js';
import '../extension/src/engine.js';

const { complete, languages } = globalThis.__lcAutocomplete;

function at(lang, source) {
  const offset = source.lastIndexOf('|');
  const result = complete(lang, source.slice(0, offset) + source.slice(offset + 1), offset);
  return { ...result, labels: result.items.map((i) => i.label), get: (l) => result.items.find((i) => i.label === l) };
}

/** Asserts some labels are offered and others aren't. */
function check(name, lang, source, yes, no = []) {
  test(`${lang}: ${name}`, () => {
    const { labels } = at(lang, source);
    for (const l of yes) assert.ok(labels.includes(l), `expected ${l} in [${labels.slice(0, 25)}]`);
    for (const l of no) assert.ok(!labels.includes(l), `did not expect ${l}`);
  });
}

const empty = (name, lang, source) =>
  test(`${lang}: ${name}`, () => assert.deepEqual(at(lang, source).labels, []));

// ---------------------------------------------------------------- Python
const py = (body, params = 'self, nums: List[int]', ret = 'int') =>
  `class Solution:\n    def solve(${params}) -> ${ret}:\n${body.split('\n').map((l) => '        ' + l).join('\n')}\n`;

check('list from annotation', 'python3', py('nums.|'), ['append', 'sort'], ['items', 'popleft']);
check('list[int] lowercase', 'python', py('nums.|', 'self, nums: list[int]'), ['append'], ['items']);
check('elements of a nested list', 'python', py('grid[0].|', 'self, grid: List[List[str]]'), ['append'], ['split']);
check('string inside nested list', 'python', py('grid[0][0].|', 'self, grid: List[List[str]]'), ['isdigit'], ['append']);
check('defaultdict(list) values', 'python', py('g = defaultdict(list)\ng[u].|'), ['append'], ['items']);
check('defaultdict(lambda: ...)', 'python', py('g = defaultdict(lambda: deque())\ng[u].|'), ['popleft']);
check('dict items', 'python', py('m = {}\nm.|'), ['items', 'setdefault'], ['append']);
check('set literal', 'python', py('s = {1, 2}\ns.|'), ['add', 'discard'], ['items']);
check('dict literal value', 'python', py('m = {1: [2]}\nm[1].|'), ['append'], ['items']);
check('set()', 'python', py('seen = set()\nseen.|'), ['add'], ['append']);
check('deque popleft gives a TreeNode', 'python', py('q = deque([root])\nwhile q:\n    node = q.popleft()\n    node.|', 'self, root: Optional[TreeNode]'), ['left', 'right', 'val'], ['append', 'neighbors']);
check('tuples unpacked from a queue', 'python', py('q = deque([(root, 0)])\nnode, d = q.popleft()\nnode.|', 'self, root: Optional[TreeNode]'), ['left'], ['append']);
check('linked list walk', 'python', py('cur = head\nwhile cur:\n    cur = cur.next\n    cur.|', 'self, head: Optional[ListNode]'), ['val', 'next'], ['left']);
check('quoted forward reference', 'python', py("node.|", "self, node: Optional['Node']", "Optional['Node']"), ['neighbors']);
check('for loop variable', 'python', py('for w in words:\n    w.|', 'self, words: List[str]'), ['upper'], ['append']);
check('enumerate', 'python', py('for i, w in enumerate(words):\n    w.|', 'self, words: List[str]'), ['upper'], ['append']);
check('zip', 'python', py('for a, b in zip(nums, words):\n    b.|', 'self, nums: List[int], words: List[str]'), ['upper']);
check('dict.items()', 'python', py('m = defaultdict(list)\nfor k, v in m.items():\n    v.|'), ['append'], ['items']);
check('comprehension variable', 'python', py('r = [w.| for w in words]', 'self, words: List[str]'), ['upper'], ['append']);
check('2D table literal', 'python', py('dp = [[0] * n for _ in range(m)]\ndp[0].|'), ['append'], ['items']);
check('self attributes and methods', 'python', 'class LRU:\n    def __init__(self, cap: int):\n        self.cap = cap\n        self.map = {}\n    def get(self, key: int) -> int:\n        self.|\n    def put(self, key, value):\n        pass\n', ['cap', 'map', 'get', 'put'], ['append']);
check('type of a self attribute', 'python', 'class LRU:\n    def __init__(self):\n        self.map = OrderedDict()\n    def get(self, key):\n        self.map.|\n', ['move_to_end']);
check('members of a user class', 'python', 'class Trie:\n    def __init__(self):\n        self.kids = {}\n        self.end = False\n\nclass Solution:\n    def f(self):\n        root = Trie()\n        root.|\n', ['kids', 'end'], ['append']);
check('string method chain', 'python', py('s.strip().split(" ")[0].|', 'self, s: str'), ['lower'], ['append']);
check('sorted(...) result', 'python', py('sorted(nums).|'), ['append'], ['items']);
check('string literal', 'python', py('"".|'), ['join'], ['append']);
check('f-string', 'python', py('f"{a}".|'), ['join'], ['append']);
check('slice keeps its type', 'python', py('s[1:].|', 'self, s: str'), ['lower'], ['append']);
check('heapq module', 'python', py('heapq.|'), ['heappush', 'heappop'], ['append']);
check('heappop element', 'python', py('h = [(1, "a")]\nc, w = heappop(h)\nw.|'), ['upper'], ['append']);
check('unknown type offers common members', 'python', py('mystery.|'), ['append', 'split', 'items']);
check('names, keywords and builtins', 'python', py('total = 0\n|'), ['total', 'nums', 'self', 'for', 'len', 'heappush', 'fori'], ['solve']);
check('nested function', 'python', py('def dfs(node):\n    pass\nd|'), ['dfs', 'defaultdict']);
check('later lines do not leak in', 'python', py('nums.|\ntotal = 1'), ['append'], ['total']);
check('unclosed bracket on an earlier line', 'python', 'class A:\n    def f(self, x: List[int]):\n        y = foo(x.|\n        return 1\n    def g(self):\n        pass\n', ['append']);
empty('comment', 'python', py('# nums.|'));
empty('string', 'python', py('"nums.|"'));
empty('docstring', 'python', py('"""nums.|"""'));
empty('naming a function', 'python', 'class A:\n    def fo|');
empty('int has no members', 'python', py('n.|', 'self, n: int'));
empty('number literal', 'python', py('x = 1.|'));

// ------------------------------------------------------------------- C++
const cc = (body, params = 'vector<int>& nums') => `class Solution {\npublic:\n    int solve(${params}) {\n        ${body}\n    }\n};`;

check('vector parameter', 'cpp', cc('nums.|'), ['push_back', 'size'], ['substr']);
check('element of map<int, vector<int>>', 'cpp', cc('unordered_map<int, vector<int>> g;\ng[0].|'), ['push_back'], ['find']);
check('std:: prefix', 'cpp', cc('std::priority_queue<int, std::vector<int>, std::greater<int>> pq;\npq.|'), ['push', 'top'], ['front']);
check('auto from a call', 'cpp', cc('queue<string> q;\nauto s = q.front();\ns.|'), ['substr'], ['push']);
check('range for', 'cpp', cc('for (auto& w : words) { w.| }', 'vector<string>& words'), ['substr'], ['push_back_x', 'emplace_back']);
check('structured binding over a map', 'cpp', cc('map<string, vector<int>> m;\nfor (auto& [k, v] : m) { v.| }'), ['push_back'], ['substr']);
check('structured binding from a pair', 'cpp', cc('queue<pair<string, int>> q;\nauto [w, d] = q.front();\nw.|'), ['substr']);
check('pair fields', 'cpp', cc('vector<pair<int,int>> v;\nv[0].|'), ['first', 'second'], ['push_back']);
check('map iterator', 'cpp', cc('unordered_map<int, string> m;\nauto it = m.find(1);\nit->|'), ['first', 'second']);
check('through a map iterator', 'cpp', cc('unordered_map<int, string> m;\nauto it = m.find(1);\nit->second.|'), ['substr'], ['first']);
check('tree pointer', 'cpp', cc('root->left->|', 'TreeNode* root'), ['val', 'left'], ['push_back']);
check('comma-separated variables', 'cpp', cc('vector<int> a, b;\nb.|'), ['push_back'], ['substr']);
check('constructor-style variable', 'cpp', cc('vector<vector<int>> dp(m, vector<int>(n, 0));\ndp[0].|'), ['push_back'], ['substr']);
check('C array of vectors', 'cpp', cc('vector<int> adj[100];\nadj[3].|'), ['push_back']);
check('user struct', 'cpp', 'struct Node2 { int key; string name; void hit(int n) {} };\n' + cc('Node2 x;\nx.|'), ['key', 'name', 'hit'], ['push_back']);
check('this->', 'cpp', 'class LRU {\n    int cap;\n    list<int> order;\npublic:\n    LRU(int c) {\n        this->|\n    }\n    int get(int k) { return 0; }\n};', ['cap', 'order', 'get'], ['push_back']);
check('field declared after use', 'cpp', 'class A {\npublic:\n    void f() { st.| }\nprivate:\n    stack<int> st;\n};', ['top'], ['front']);
check('typedef and using', 'cpp', 'using vi = vector<int>;\ntypedef pair<int, string> pis;\n' + cc('pis p;\np.second.|'), ['substr']);
check('std:: names', 'cpp', cc('std::|'), ['sort', 'vector', 'max']);
check('lambda is offered as a function', 'cpp', cc('function<int(int)> dfs = [&](int u) -> int { return 0; };\nd|'), ['dfs']);
check('ternary', 'cpp', cc('auto s = a < b ? words[0] : words[1];\ns.|', 'vector<string>& words'), ['substr'], ['push']);
check('names and builtins', 'cpp', cc('int total = 0;\n|'), ['total', 'nums', 'solve', 'vector', 'sort', 'for', 'INT_MAX']);
empty('naming a variable', 'cpp', cc('vector<int> re|'));
empty('line comment', 'cpp', cc('// nums.|'));
empty('comparison is not a member access', 'cpp', cc('int n; n.|'));
test('cpp: "." on a pointer asks for "->"', () => {
  assert.equal(at('cpp', cc('root.|', 'TreeNode* root')).arrow, true);
  assert.equal(at('cpp', cc('nums.|')).arrow, false);
  assert.equal(at('cpp', cc('root->|', 'TreeNode* root')).arrow, false);
});

// ------------------------------------------------------------------ Java
const jv = (body, params = 'int[] nums') => `class Solution {\n    public int solve(${params}) {\n        ${body}\n    }\n}`;

check('array length', 'java', jv('nums.|'), ['length', 'clone'], ['size']);
check('map', 'java', jv('Map<Integer, List<Integer>> g = new HashMap<>();\ng.|'), ['getOrDefault', 'entrySet'], ['add']);
check('generic return type', 'java', jv('Map<Integer, List<Integer>> g = new HashMap<>();\ng.get(1).|'), ['add', 'size'], ['getOrDefault']);
check('map entries', 'java', jv('Map<String, Integer> m = new HashMap<>();\nfor (Map.Entry<String, Integer> e : m.entrySet()) { e.getKey().| }'), ['charAt'], ['getKey']);
check('var over entrySet', 'java', jv('Map<String, Integer> m = new HashMap<>();\nfor (var e : m.entrySet()) { e.| }'), ['getKey', 'getValue'], ['charAt']);
check('StringBuilder chain', 'java', jv('StringBuilder sb = new StringBuilder();\nsb.append(1).|'), ['reverse', 'append'], ['add']);
check('char array from string', 'java', jv('s.toCharArray().|', 'String s'), ['length'], ['charAt']);
check('2D array row', 'java', jv('grid[0].|', 'int[][] grid'), ['length']);
check('priority queue', 'java', jv('PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a[0] - b[0]);\npq.|'), ['offer', 'poll'], ['getOrDefault']);
check('poll gives an array', 'java', jv('Queue<int[]> q = new LinkedList<>();\nq.poll().|'), ['length'], ['offer']);
check('static Math', 'java', jv('Math.|'), ['max', 'abs'], ['length']);
check('static Integer', 'java', jv('Integer.|'), ['MAX_VALUE', 'parseInt']);
check('constructor expression', 'java', jv('new ArrayList<Integer>().|'), ['add'], ['getOrDefault']);
check('user class', 'java', 'class LRU {\n    class DNode { int key; DNode prev, next; }\n    DNode head = new DNode();\n    int get(int k) { return head.next.| }\n}', ['key', 'prev', 'next'], ['val']);
check('this', 'java', 'class A {\n    private int cap;\n    void f(int x) { this.| }\n}', ['cap', 'f'], ['x']);
check('after new', 'java', jv('List<Integer> a = new |'), ['ArrayList', 'HashMap'], ['List', 'nums', 'for']);
check('names and types', 'java', jv('int total = 0;\n|'), ['total', 'nums', 'HashMap', 'Math', 'return']);
empty('naming a variable', 'java', jv('List<Integer> re|'));
empty('block comment', 'java', jv('/* nums.| */'));

// ----------------------------------------------------------- JavaScript
const doc = (types, name = 'solve') => `/**\n${types.map((t) => ` * @param {${t}`).join('\n')}\n */\nvar ${name} = function(${types.map((t) => t.split(' ').at(-1)).join(', ')}) {\n`;

check('type from JSDoc', 'javascript', doc(['number[]} nums']) + 'nums.|\n};', ['push', 'length'], ['charAt']);
check('string from JSDoc', 'javascript', doc(['string[]} words']) + 'words[0].|\n};', ['charAt'], ['push']);
check('new Map()', 'javascript', doc(['number[]} nums']) + 'const m = new Map();\nm.|\n};', ['set', 'has'], ['push']);
check('new Set(nums)', 'javascript', doc(['string[]} w']) + 'for (const x of new Set(w)) { x.| }\n};', ['charAt'], ['add']);
check('arrow parameter', 'javascript', doc(['string[]} w']) + 'w.map(x => x.|)\n};', ['charAt'], ['push']);
check('sort callback', 'javascript', doc(['number[][]} w']) + 'w.sort((a, b) => b.|)\n};', ['push'], ['charAt']);
check('tree node', 'javascript', doc(['TreeNode} root']) + 'const q = [root];\nwhile (q.length) { const node = q.shift(); node.| }\n};', ['left', 'right'], ['push']);
check('grid built with Array.from', 'javascript', 'const g = Array.from({ length: n }, () => new Array(m).fill(0));\ng[0].|', ['push'], ['charAt']);
check('class fields through this', 'javascript', 'class LRU {\n  constructor(cap) {\n    this.cap = cap;\n    this.map = new Map();\n  }\n  get(key) { this.| }\n}', ['cap', 'map', 'get'], ['push']);
check('prototype-style class', 'javascript', 'var LRU = function(c) {\n  this.map = new Map();\n};\nLRU.prototype.get = function(key) {\n  this.map.|\n};', ['has'], ['push']);
check('Math', 'javascript', 'const a = Math.|', ['floor', 'max']);
check('TypeScript annotations', 'typescript', 'function f(nums: number[], m: Map<string, number[]>): number {\n  m.get("a")!.|\n}', ['push'], ['has']);
check('TypeScript union', 'typescript', 'function f(head: ListNode | null): number {\n  head.|\n}', ['val', 'next'], ['push']);
check('names', 'javascript', doc(['number[]} nums']) + 'let total = 0;\nconst dfs = (u) => {};\n|\n};', ['total', 'nums', 'dfs', 'parseInt', 'const']);
empty('naming a variable', 'javascript', 'const fo|');

// ------------------------------------------------------- Other languages
check('keywords, names, snippets', 'golang', 'func f(nums []int) int {\n  total := 0\n  |\n}', ['total', 'nums', 'range', 'len', 'fori']);
check('members already used', 'go', 'x.Left = 1\nx.|', ['Left'], ['x', 'func']);
check('SQL keywords', 'mysql', 'SELECT name FROM Users WHERE n|', ['name', 'Users', 'SELECT', 'JOIN']);
test('unsupported language gives nothing', () => assert.deepEqual(complete('plaintext', 'abc', 3).items, []));

// -------------------------------------------------- Imports and bare names
const bare = (lang, source, label) =>
  test(`${lang}: bare ${label} in ${JSON.stringify(source)}`, () => {
    const item = at(lang, source).get(label);
    assert.ok(item, 'not offered');
    assert.deepEqual([item.insert, item.snippet], [label, false]);
  });

bare('python', 'from collections import deq|', 'deque');
bare('python', 'from collections import Counter, deq|', 'deque');
bare('python', 'from collections import (\n    deq|\n)', 'deque');
bare('python', 'import heapq\nfrom typing import Li|\n\nclass Solution:\n    pass', 'List');
bare('python', 'from functools import lru|', 'lru_cache');
bare('python', 'from coll|', 'collections');
bare('python', 'import hea|', 'heapq');
bare('python', 'g = defaultdict(li|)', 'list');
bare('python', 'a = list(map(ab|, b))', 'abs');
bare('python', 'w.sort(key=le|)', 'len');
bare('python', 'def f(a: li|): pass', 'list');
bare('python', 'def f(a) -> li|', 'list');
bare('python', 'isinstance(a, li|)', 'list');
bare('java', 'import java.util.Arr|', 'ArrayList');
bare('cpp', 'using std::so|;', 'sort');
bare('cpp', 'using std::vec|;', 'vector');
check('imports list only that module', 'python', 'from collections import |', ['deque', 'Counter'], ['for', 'heappush', 'fori']);
check('module names', 'python', 'import |', ['math', 'typing'], ['str', 'len']);
check('import keyword', 'python', 'from collections i|', ['import'], ['deque']);
empty('naming an import', 'python', 'import numpy as n|');
test('calls elsewhere keep their parentheses', () => {
  const insert = (source, label) => at('python', source).get(label).insert;
  assert.equal(insert('from collections import deque\nq = deq|', 'deque'), 'deque($1)$0');
  assert.equal(insert('x = foo(le|)', 'len'), 'len($1)$0');
  assert.equal(insert('x = nums[le|]', 'len'), 'len($1)$0');
  assert.equal(insert('f = lambda a: le|', 'len'), 'len($1)$0');
  assert.equal(insert('if x: le|', 'len'), 'len($1)$0');
  assert.equal(insert('else: le|', 'len'), 'len($1)$0');
  assert.equal(at('cpp', 'using vi = vec|;').get('vector').insert, 'vector<$1>$0');
});
check('return annotation', 'python', 'def f(a) -> |', ['List', 'list'], ['append']);
check('names inside a lambda', 'java', jv('int total = 0;\nArrays.sort(nums, (a, b) -> |);'), ['total', 'nums', 'Math'], ['getOrDefault', 'charAt']);

// ------------------------------------------------------------ Insertion
test('calls insert a cursor stop; no-argument calls do not', () => {
  const r = at('python', py('nums.|'));
  assert.deepEqual([r.get('append').insert, r.get('append').snippet], ['append($1)$0', true]);
  assert.deepEqual([r.get('copy').insert, r.get('copy').snippet], ['copy()', false]);
});
test('existing parentheses are kept', () => {
  assert.equal(at('python', py('nums.app|(3)')).get('append').insert, 'append');
});
test('Java constructors get a diamond', () => {
  assert.equal(at('java', jv('List<Integer> a = new |')).get('ArrayList').insert, 'ArrayList<>($1)$0');
});
test('start is the beginning of the word', () => {
  const source = py('nums.app|');
  assert.equal(at('python', source).start, source.indexOf('app|'));
});
test('no duplicate labels', () => {
  for (const [lang, src] of [['python', py('|')], ['cpp', cc('|')], ['java', jv('|')], ['javascript', '|'], ['cpp', cc('foo.|')]]) {
    const { labels } = at(lang, src);
    assert.equal(new Set(labels).size, labels.length, lang);
  }
});

// ----------------------------------------------------------- Robustness
test('every language survives every prefix of a file', () => {
  const samples = {
    python: py('q = deque([(root, 0)])\nfor i, (a, b) in enumerate(zip(x, y)):\n    self.z = a[1:2] if b else {1: "x"}\n    m[i], n = n, lambda k: k.v'),
    cpp: '#include <map>\ntemplate <class T> struct S { T v; };\n' + cc('auto f = [&](int a, auto&& b) { return a < b.x; };\nfor (auto& [k, v] : m) { int a[2][3] = {1}, *p = new int[3]; }'),
    java: jv('int[][] a = new int[3][4], b = {{1}};\nfor (Map.Entry<String, ? extends List<int[]>> e : m.entrySet()) { char c = \'x\'; }'),
    javascript: doc(['number[]} nums']) + 'const [a, { b: c, ...d }] = `x${1}`, e = async (x, [y, z] = []) => x?.y;\nclass A extends B { #p = 1; get q() { return this.p } }\n};',
  };
  for (const lang of Object.keys(languages)) {
    const text = samples[lang] || samples.cpp;
    for (let i = 0; i <= text.length; i++) {
      complete(lang, text, i);
      complete(lang, text.slice(0, i), i);
    }
  }
});
test('a long file stays fast', () => {
  const body = Array.from({ length: 400 }, (_, i) => `cur${i % 7} = cur${(i + 1) % 7}.foo(x${i}, [y, z])`).join('\n');
  const source = py(body + '\ncur1.|');
  const t0 = performance.now();
  at('python', source);
  const ms = performance.now() - t0;
  assert.ok(ms < 150, `${ms} ms`);
});
