import type { KnowledgeTopic } from '@interviewiq/shared';

export interface SeedKnowledgeChunk {
  title: string;
  topic: KnowledgeTopic;
  tags: string[];
  content: string;
  keyPoints: string[];
  source: string;
}

export const CURATED_KNOWLEDGE_CORPUS: SeedKnowledgeChunk[] = [
  {
    title: 'Hash Tables, Collisions, and Time Complexity',
    topic: 'dsa',
    tags: ['hashing', 'time complexity', 'maps', 'dsa'],
    content:
      'Hash tables map keys to buckets via a deterministic hash function, delivering O(1) average-case lookup, insertion, and deletion, and O(n) worst-case when all keys collide. Collisions are resolved using separate chaining (linked lists/trees per bucket) or open addressing (linear probing, quadratic probing, double hashing). Maintaining a load factor threshold (typically 0.75) triggers dynamic resizing and rehashing.',
    keyPoints: [
      'O(1) average lookup/insert, O(n) worst-case under adversarial collisions',
      'Separate chaining vs open addressing trade-offs',
      'Load factor and dynamic rehashing',
    ],
    source: 'InterviewIQ Core DSA Corpus',
  },
  {
    title: 'Graph Traversal: BFS vs DFS and Shortest Paths',
    topic: 'dsa',
    tags: ['bfs', 'dfs', 'graphs', 'dijkstra', 'dsa'],
    content:
      'Breadth-First Search uses a queue to explore level by level in O(V+E) time and guarantees the shortest path in unweighted graphs. Depth-First Search uses recursion or a stack in O(V+E) time, excelling at cycle detection, topological sorting, and connected components. Weighted non-negative graphs use Dijkstra in O((V+E) log V) with a min-heap.',
    keyPoints: [
      'BFS finds shortest unweighted path using a queue in O(V+E)',
      'DFS supports cycle detection and topological sort',
      'Dijkstra handles non-negative weights via priority queue',
    ],
    source: 'InterviewIQ Core DSA Corpus',
  },
  {
    title: 'Dynamic Programming: Memoization vs Tabulation',
    topic: 'dsa',
    tags: ['dp', 'memoization', 'tabulation', 'recursion'],
    content:
      'Dynamic programming solves problems exhibiting optimal substructure and overlapping subproblems. Top-down memoization caches recursive subproblem outputs lazily, while bottom-up tabulation fills a state table iteratively and often enables rolling-array space optimization.',
    keyPoints: [
      'Identify optimal substructure and overlapping subproblems',
      'Define state transitions and base cases explicitly',
      'Optimize space using rolling 1D state when applicable',
    ],
    source: 'InterviewIQ Core DSA Corpus',
  },
  {
    title: 'ACID Properties and Transaction Isolation Levels',
    topic: 'dbms',
    tags: ['acid', 'transactions', 'isolation', 'sql', 'dbms'],
    content:
      'ACID guarantees Atomicity (all-or-nothing via undo logs), Consistency (invariants preserved), Isolation (concurrent transactions appear serialized via locks or MVCC), and Durability (committed writes survive crashes via write-ahead logging). Standard SQL isolation levels—Read Uncommitted, Read Committed, Repeatable Read, Serializable—trade concurrency against anomalies like dirty reads, non-repeatable reads, and phantom reads.',
    keyPoints: [
      'WAL ensures durability and atomicity on crash recovery',
      'MVCC avoids read-write blocking in Read Committed / Repeatable Read',
      'Phantom reads prevented via range locks or Serializable isolation',
    ],
    source: 'InterviewIQ Core DBMS Corpus',
  },
  {
    title: 'Database Indexing: B+ Trees and Query Optimization',
    topic: 'dbms',
    tags: ['b-tree', 'indexing', 'query optimization', 'sql'],
    content:
      'B+ trees keep all row pointers in linked leaf nodes and high fan-out internal nodes, optimizing disk I/O for both point lookups and range scans in O(log n). Composite indexes follow the leftmost prefix rule. Over-indexing slows INSERT/UPDATE/DELETE operations and increases storage footprint.',
    keyPoints: [
      'B+ tree leaf linking accelerates range queries',
      'Leftmost prefix rule governs multi-column indexes',
      'Read speedup vs write amplification trade-off',
    ],
    source: 'InterviewIQ Core DBMS Corpus',
  },
  {
    title: 'Processes vs Threads, Context Switching, and Deadlocks',
    topic: 'os',
    tags: ['process', 'thread', 'deadlock', 'concurrency', 'os'],
    content:
      'Processes have isolated virtual address spaces and OS resources, whereas threads within a process share heap/code memory while keeping separate stacks and registers. Deadlocks occur when four Coffman conditions hold simultaneously: mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one condition prevents deadlock.',
    keyPoints: [
      'Isolated virtual address space per process vs shared heap across threads',
      'Context switching process page tables (TLB flush) costs more than thread switches',
      'Coffman conditions: mutual exclusion, hold-and-wait, no preemption, circular wait',
    ],
    source: 'InterviewIQ Core OS Corpus',
  },
  {
    title: 'Virtual Memory, Paging, and Page Replacement',
    topic: 'os',
    tags: ['virtual memory', 'paging', 'tlb', 'lru', 'os'],
    content:
      'Virtual memory maps virtual pages to physical frames using multi-level page tables accelerated by the Translation Lookaside Buffer (TLB). When a page is absent from RAM, a page fault occurs and the OS loads it from disk, evicting a victim frame using approximations of LRU (like Clock algorithm) to minimize thrashing.',
    keyPoints: [
      'TLB caches recent virtual-to-physical translations',
      'Page faults trigger OS trap to load missing pages from backing store',
      'Working set stability prevents thrashing',
    ],
    source: 'InterviewIQ Core OS Corpus',
  },
  {
    title: 'TCP vs UDP, Three-Way Handshake, and TLS',
    topic: 'cn',
    tags: ['tcp', 'udp', 'tls', 'http', 'networking'],
    content:
      'TCP provides reliable, ordered, congestion-controlled byte streams established via a SYN / SYN-ACK / ACK handshake, making it ideal for HTTP, databases, and file transfer. UDP provides minimal-overhead connectionless datagrams suited for real-time audio/video, DNS, and QUIC. TLS layers confidentiality, integrity, and server authentication via asymmetric key exchange (ECDHE) and symmetric AEAD ciphers.',
    keyPoints: [
      'TCP guarantees ordering, retransmission, and flow/congestion control',
      'UDP sacrifices delivery guarantees for low latency',
      'TLS combines ECDHE key exchange, certificates, and symmetric encryption',
    ],
    source: 'InterviewIQ Core Networking Corpus',
  },
  {
    title: 'HTTP/2, HTTP/3, REST Semantics, and Status Codes',
    topic: 'cn',
    tags: ['http', 'rest', 'idempotency', 'status codes'],
    content:
      'REST relies on uniform resource semantics and idempotent methods: GET, PUT, and DELETE are idempotent; POST is non-idempotent. HTTP/2 multiplexes streams over a single TCP connection with HPACK header compression, while HTTP/3 runs over QUIC (UDP) to eliminate TCP head-of-line blocking.',
    keyPoints: [
      'GET/PUT/DELETE idempotency vs POST creation semantics',
      '2xx success, 4xx client errors (401 authn vs 403 authz), 5xx server faults',
      'HTTP/3 over QUIC eliminates transport head-of-line blocking',
    ],
    source: 'InterviewIQ Core Networking Corpus',
  },
  {
    title: 'SOLID Principles and Composition Over Inheritance',
    topic: 'oop',
    tags: ['solid', 'oop', 'design patterns', 'clean code'],
    content:
      'SOLID principles—Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion—promote modular, testable software. Preferring object composition over deep inheritance hierarchies avoids fragile base classes and lets behavior swap cleanly at runtime via interfaces.',
    keyPoints: [
      'Dependency Inversion decouples high-level policy from low-level drivers',
      'Liskov Substitution requires subtypes honor superclass contracts',
      'Composition avoids fragile base-class coupling',
    ],
    source: 'InterviewIQ Core OOP Corpus',
  },
  {
    title: 'Distributed Caching, Eviction, and Consistency Patterns',
    topic: 'system_design',
    tags: ['caching', 'redis', 'cache-aside', 'system design'],
    content:
      'Cache-aside loads data into cache lazily on misses and invalidates or updates cache on writes. Write-through writes synchronously to cache and DB, prioritizing consistency at higher write latency. Eviction policies like LRU or LFU bound memory, while jittered TTLs and singleflight locks prevent cache stampedes.',
    keyPoints: [
      'Cache-aside vs write-through vs write-behind trade-offs',
      'Mitigate cache stampede via request coalescing and TTL jitter',
      'Consistent hashing minimizes key remapping when scaling nodes',
    ],
    source: 'InterviewIQ System Design Corpus',
  },
  {
    title: 'Rate Limiting, Load Balancing, and Message Queues',
    topic: 'system_design',
    tags: ['rate limiting', 'load balancer', 'kafka', 'queues', 'system design'],
    content:
      'Token bucket and sliding-window log/counter algorithms protect APIs from spikes and abuse. L7 load balancers route based on HTTP paths/headers and perform health checks, while asynchronous message queues decouple producers from consumers, absorb traffic bursts, and enable idempotent retries with dead-letter queues.',
    keyPoints: [
      'Token bucket allows controlled bursts unlike fixed windows',
      'Async queues absorb spikes and isolate slow downstream services',
      'Dead-letter queues and idempotency keys handle retries safely',
    ],
    source: 'InterviewIQ System Design Corpus',
  },
  {
    title: 'CAP Theorem, Sharding, and Replication Trade-offs',
    topic: 'system_design',
    tags: ['cap', 'sharding', 'replication', 'distributed systems'],
    content:
      'During a network partition (P), a distributed data store must choose between linearizable Consistency (CP) and high Availability (AP). Read replicas scale read throughput with eventual consistency lag, whereas horizontal sharding partitions writes by shard key while avoiding hot partitions.',
    keyPoints: [
      'Partition tolerance is mandatory; trade off CP vs AP during partitions',
      'Leader-follower replication scales reads and introduces replication lag',
      'Shard key selection prevents hot spots and cross-shard joins',
    ],
    source: 'InterviewIQ System Design Corpus',
  },
  {
    title: 'React Rendering, Reconciliation, and Web Security (XSS/CSRF)',
    topic: 'web',
    tags: ['react', 'dom', 'xss', 'csrf', 'web'],
    content:
      'React schedules declarative UI updates using fiber reconciliation and stable list keys to minimize DOM mutations. Web applications defend against XSS via contextual output encoding, avoiding raw HTML injection, and strict Content Security Policy (CSP), while preventing CSRF using SameSite cookies paired with unpredictable CSRF tokens.',
    keyPoints: [
      'Stable keys preserve component state across reorders',
      'XSS defense relies on output escaping and strict CSP',
      'CSRF defense pairs HTTP-only SameSite cookies with header tokens',
    ],
    source: 'InterviewIQ Web Engineering Corpus',
  },
  {
    title: 'Node.js Event Loop, Backpressure, and Async Concurrency',
    topic: 'web',
    tags: ['nodejs', 'event loop', 'streams', 'promises', 'web'],
    content:
      'Node.js executes JavaScript on a single thread driven by libuv phases (timers, poll, check) plus microtask queues (Promise callbacks) drained between phases. CPU-heavy tasks block the event loop and should be offloaded to worker threads or separate services, while streams use backpressure to prevent memory exhaustion.',
    keyPoints: [
      'Microtasks run immediately after current operation before next macrotask phase',
      'Avoid synchronous I/O or heavy CPU loops on main event loop',
      'Streams respect backpressure between fast producers and slow consumers',
    ],
    source: 'InterviewIQ Web Engineering Corpus',
  },
  {
    title: 'Bias-Variance Trade-off, Regularization, and Evaluation Metrics',
    topic: 'ml',
    tags: ['ml', 'bias-variance', 'precision-recall', 'overfitting'],
    content:
      'High bias causes underfitting on both train and validation sets; high variance causes overfitting to training noise. L1/L2 regularization, dropout, cross-validation, and early stopping control variance. For imbalanced classes, precision, recall, F1, and PR-AUC are far more informative than raw accuracy.',
    keyPoints: [
      'Diagnose bias vs variance using train vs validation gap',
      'Use F1 / PR-AUC over accuracy on skewed datasets',
      'Prevent data leakage by fitting scalers strictly on training folds',
    ],
    source: 'InterviewIQ Applied ML Corpus',
  },
  {
    title: 'Behavioral Interviews: STAR Method and Ownership Signals',
    topic: 'behavioral',
    tags: ['star', 'behavioral', 'leadership', 'conflict'],
    content:
      'Strong behavioral answers follow STAR: briefly establish Situation and Task (~20%), focus heavily on individual Actions and trade-offs (~60%, using "I" rather than "we"), and conclude with quantified Results and reflection (~20%). Highlighting disagreement resolution with data and post-incident learning demonstrates seniority.',
    keyPoints: [
      'Keep Situation/Task concise; emphasize personal Action and rationale',
      'Quantify Results (latency, revenue, reliability, hours saved)',
      'Share genuine learnings when discussing failures or conflicts',
    ],
    source: 'InterviewIQ Behavioral Framework',
  },
  {
    title: 'HR Screening: Motivation, Career Alignment, and Culture Add',
    topic: 'hr',
    tags: ['hr', 'motivation', 'culture', 'strengths'],
    content:
      'HR interviewers assess motivation clarity, role alignment, self-awareness, and adaptability. Connect past achievements to the target team mission, frame weaknesses as actively managed habits with concrete guardrails, and ask thoughtful questions about success criteria in the first 90 days.',
    keyPoints: [
      'Align past impact directly with role responsibilities',
      'Frame growth areas honestly alongside mitigation habits',
      'Show curiosity, accountability, and collaborative communication',
    ],
    source: 'InterviewIQ HR Coaching Corpus',
  },
];
