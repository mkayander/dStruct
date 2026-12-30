// Developer-authored before observing runtime results. Keep failures in the denominator.
// Each @ locates an expected completed write. No marker reaches either runtime.
// Strings in the outcome column denote expected exceptions, numbers denote returns.
// wrongProduct and wrongLast deliberately preserve incorrect solutions.
type Pair = [
  entry: string,
  parameters: string,
  args: unknown[],
  outcome: number | string,
  binding: string,
  value: number,
  javascript: string,
  python: string,
  after?: unknown[],
];

export const pairs: Pair[] = [
  [
    "twoPointers",
    "nums,target",
    [[2, 4, 8, 11], 12],
    1,
    "pair",
    13,
    `let left=0, right=nums.length-1
while(left<right){
  @const pair=nums[left]+nums[right]
  if(pair===target) return left
  if(pair<target) left++
  else right--
}
return -1`,
    `left,right=0,len(nums)-1
while left<right:
    @pair=nums[left]+nums[right]
    if pair==target: return left
    if pair<target: left+=1
    else: right-=1
return -1`,
  ],
  [
    "movingSum",
    "values",
    [[5, -2, 7, 3]],
    10,
    "window",
    3,
    `@let window=values[0]+values[1]
let best=window
for(let i=2;i<values.length;i++){
  window+=values[i]-values[i-2]
  best=Math.max(best,window)
}
return best`,
    `@window=values[0]+values[1]
best=window
for i in range(2,len(values)):
    window+=values[i]-values[i-2]
    best=max(best,window)
return best`,
  ],
  [
    "lowerBound",
    "nums,key",
    [[2, 5, 5, 9], 5],
    1,
    "middle",
    2,
    `let lo=0, hi=nums.length
while(lo<hi){
  @const middle=Math.floor((lo+hi)/2)
  if(nums[middle]<key) lo=middle+1
  else hi=middle
}
return lo`,
    `lo,hi=0,len(nums)
while lo<hi:
    @middle=(lo+hi)//2
    if nums[middle]<key: lo=middle+1
    else: hi=middle
return lo`,
  ],
  [
    "gcd",
    "first,second",
    [27, 12],
    3,
    "rest",
    3,
    `while(second){
  @const rest=first%second
  first=second
  second=rest
}
return first`,
    `while second:
    @rest=first%second
    first,second=second,rest
return first`,
  ],
  [
    "reverseDigits",
    "number",
    [702],
    207,
    "digit",
    2,
    `let reversed=0
while(number>0){
  @const digit=number%10
  reversed=reversed*10+digit
  number=Math.floor(number/10)
}
return reversed`,
    `reversed=0
while number>0:
    @digit=number%10
    reversed=reversed*10+digit
    number//=10
return reversed`,
  ],
  [
    "minimum",
    "seq",
    [[9, 7, 8, 3]],
    3,
    "least",
    7,
    `let least=seq[0]
for(const element of seq){
  if(element<least){
    @least=element
  }
}
return least`,
    `least=seq[0]
for element in seq:
    if element<least:
        @least=element
return least`,
  ],
  [
    "prefix",
    "nums",
    [[3, 2, 1]],
    6,
    "running",
    5,
    `let running=0
for(let i=0;i<nums.length;i++){
  @running+=nums[i]
  nums[i]=running
}
return running`,
    `running=0
for i in range(len(nums)):
    @running+=nums[i]
    nums[i]=running
return running`,
    [[3, 5, 6]],
  ],
  [
    "swapEnds",
    "items",
    [[7, 9, 2]],
    2,
    "temp",
    7,
    `const alias=items
@const temp=alias[0]
alias[0]=items.at(-1)
alias[items.length-1]=temp
return items[0]`,
    `alias=items
@temp=alias[0]
alias[0]=items[-1]
alias[-1]=temp
return items[0]`,
    [[2, 9, 7]],
  ],
  [
    "bubble",
    "keys",
    [[3, 1, 2]],
    3,
    "saved",
    3,
    `for(let i=keys.length-1;i>0;i--){
  for(let j=0;j<i;j++){
    if(keys[j]>keys[j+1]){
      @const saved=keys[j]
      keys[j]=keys[j+1]
      keys[j+1]=saved
    }
  }
}
return keys.at(-1)`,
    `for i in range(len(keys)-1,0,-1):
    for j in range(i):
        if keys[j]>keys[j+1]:
            @saved=keys[j]
            keys[j]=keys[j+1]
            keys[j+1]=saved
return keys[-1]`,
    [[1, 2, 3]],
  ],
  [
    "insertLast",
    "arr",
    [[2, 4, 8, 3]],
    3,
    "cursor",
    2,
    `const held=arr.at(-1)
@let cursor=arr.length-2
while(cursor>=0 && arr[cursor]>held){
  arr[cursor+1]=arr[cursor]
  cursor--
}
arr[cursor+1]=held
return arr[1]`,
    `held=arr[-1]
@cursor=len(arr)-2
while cursor>=0 and arr[cursor]>held:
    arr[cursor+1]=arr[cursor]
    cursor-=1
arr[cursor+1]=held
return arr[1]`,
    [[2, 3, 4, 8]],
  ],
  [
    "triangular",
    "size",
    [4],
    10,
    "smaller",
    6,
    `if(size===0) return 0
@const smaller=triangular(size-1)
return size+smaller`,
    `if size==0: return 0
@smaller=triangular(size-1)
return size+smaller`,
  ],
  [
    "power",
    "base,exp",
    [3, 5],
    243,
    "half",
    9,
    `if(exp===0) return 1
@const half=power(base,Math.floor(exp/2))
return half*half*(exp%2?base:1)`,
    `if exp==0: return 1
@half=power(base,exp//2)
return half*half*(base if exp%2 else 1)`,
  ],
  [
    "memoFib",
    "rank",
    [5],
    5,
    "answer",
    3,
    `const cache={}
function visit(depth){
  if(depth<=1) return depth
  if(depth in cache) return cache[depth]
  @const answer=visit(depth-1)+visit(depth-2)
  cache[depth]=answer
  return answer
}
return visit(rank)`,
    `cache={}
def visit(depth):
    if depth<=1: return depth
    if depth in cache: return cache[depth]
    @answer=visit(depth-1)+visit(depth-2)
    cache[depth]=answer
    return answer
return visit(rank)`,
  ],
  [
    "listSum",
    "values",
    [[4, 1, 7]],
    12,
    "subtotal",
    8,
    `let head=null
for(const value of values) head={value,next:head}
let subtotal=0
while(head){
  @subtotal+=head.value
  head=head.next
}
return subtotal`,
    `head=None
for value in values: head={"value":value,"next":head}
subtotal=0
while head:
    @subtotal+=head["value"]
    head=head["next"]
return subtotal`,
  ],
  [
    "treeHeight",
    "root",
    [{ value: 1, left: { value: 2, left: null, right: null }, right: null }],
    2,
    "height",
    2,
    `if(!root) return 0
@const height=1+Math.max(treeHeight(root.left),treeHeight(root.right))
return height`,
    `if root is None: return 0
@height=1+max(treeHeight(root["left"]),treeHeight(root["right"]))
return height`,
  ],
  [
    "bfs",
    "edges",
    [[[1, 2], [2], [], [0]]],
    3,
    "vertex",
    2,
    `const pending=[0], seen=new Set([0])
while(pending.length){
  @const vertex=pending.shift()
  for(const next of edges[vertex]){
    if(seen.has(next)) continue
    seen.add(next)
    pending.push(next)
  }
}
return seen.size`,
    `pending=[0]
seen={0}
while pending:
    @vertex=pending.pop(0)
    for nxt in edges[vertex]:
        if nxt in seen: continue
        seen.add(nxt)
        pending.append(nxt)
return len(seen)`,
  ],
  [
    "outDegree",
    "pairs",
    [
      [
        [1, 3],
        [2, 4],
        [1, 2],
      ],
    ],
    2,
    "count",
    2,
    `const freq=new Map()
for(const [start,end] of pairs){
  @const count=(freq.get(start)||0)+1
  freq.set(start,count)
}
return freq.get(1)`,
    `freq={}
for start,end in pairs:
    @count=freq.get(start,0)+1
    freq[start]=count
return freq[1]`,
  ],
  [
    "diagonal",
    "grid",
    [
      [
        [2, 5],
        [6, 9],
      ],
    ],
    11,
    "result",
    11,
    `let result=0
for(let i=0;i<grid.length;i++){
  @result+=grid[i][i]
}
return result`,
    `result=0
for i in range(len(grid)):
    @result+=grid[i][i]
return result`,
  ],
  [
    "rotateRow",
    "table",
    [
      [
        [2, 7, 9],
        [4, 6, 8],
      ],
    ],
    9,
    "last",
    9,
    `const row=table[0]
@const last=row.pop()
row.unshift(last)
return table[0][0]`,
    `row=table[0]
@last=row.pop()
row.insert(0,last)
return table[0][0]`,
    [
      [
        [9, 2, 7],
        [4, 6, 8],
      ],
    ],
  ],
  [
    "siftUp",
    "heap",
    [[3, 8, 7, 1]],
    1,
    "parent",
    1,
    `let child=heap.length-1
while(child>0){
  @const parent=Math.floor((child-1)/2)
  if(heap[parent]<=heap[child]) break
  const old=heap[child]
  heap[child]=heap[parent]
  heap[parent]=old
  child=parent
}
return heap[0]`,
    `child=len(heap)-1
while child>0:
    @parent=(child-1)//2
    if heap[parent]<=heap[child]: break
    heap[child],heap[parent]=heap[parent],heap[child]
    child=parent
return heap[0]`,
    [[1, 3, 7, 8]],
  ],
  [
    "longestRun",
    "letters",
    ["abbbca"],
    3,
    "streak",
    2,
    `let streak=1, best=1
for(let i=1;i<letters.length;i++){
  @streak=letters[i]===letters[i-1]?streak+1:1
  best=Math.max(best,streak)
}
return best`,
    `streak=best=1
for i in range(1,len(letters)):
    @streak=streak+1 if letters[i]==letters[i-1] else 1
    best=max(best,streak)
return best`,
  ],
  [
    "depth",
    "text",
    ["(()())"],
    2,
    "level",
    2,
    `let peak=0, level=0
for(const token of text){
  @level+=token==="("?1:-1
  peak=Math.max(peak,level)
}
return peak`,
    `peak=level=0
for token in text:
    @level+=1 if token=="(" else -1
    peak=max(peak,level)
return peak`,
  ],
  [
    "palindromeMismatch",
    "word",
    ["abca"],
    1,
    "misses",
    1,
    `let misses=0
for(let i=0;i<word.length/2;i++){
  if(word[i]!==word.at(-i-1)){
    @misses++
  }
}
return misses`,
    `misses=0
for i in range(len(word)//2):
    if word[i]!=word[-i-1]:
        @misses+=1
return misses`,
  ],
  [
    "digitCount",
    "text",
    ["c04x9"],
    3,
    "found",
    2,
    `let found=0
for(const char of text){
  if(char>="0" && char<="9"){
    @found+=1
  }
}
return found`,
    `found=0
for char in text:
    if "0"<=char<="9":
        @found+=1
return found`,
  ],
  [
    "wordLengths",
    "text",
    ["red green blue"],
    5,
    "length",
    5,
    `const words=text.split(" ")
let longest=0
for(const word of words){
  @const length=word.length
  longest=Math.max(longest,length)
}
return longest`,
    `words=text.split(" ")
longest=0
for word in words:
    @length=len(word)
    longest=max(longest,length)
return longest`,
  ],
  [
    "distinct",
    "text",
    ["balloon"],
    5,
    "unique",
    5,
    `const keys=new Set(text)
@const unique=keys.size
return unique`,
    `keys=set(text)
@unique=len(keys)
return unique`,
  ],
  [
    "charHistogram",
    "letters",
    ["bananas"],
    3,
    "seen",
    3,
    `const counts={}
for(const char of letters){
  @const seen=(counts[char]??0)+1
  counts[char]=seen
}
return counts.a`,
    `counts={}
for char in letters:
    @seen=counts.get(char,0)+1
    counts[char]=seen
return counts["a"]`,
  ],
  [
    "reverseStack",
    "letters",
    ["abcd"],
    4,
    "size",
    3,
    `const pile=letters.split("")
let reversed=""
while(pile.length){
  reversed+=pile.pop()
  @const size=pile.length
}
return reversed.length`,
    `pile=list(letters)
reversed=""
while pile:
    reversed+=pile.pop()
    @size=len(pile)
return len(reversed)`,
  ],
  [
    "matchPrefix",
    "text,pattern",
    ["stone", "stair"],
    2,
    "matched",
    2,
    `let matched=0
while(matched<pattern.length && text[matched]===pattern[matched]){
  @matched++
}
return matched`,
    `matched=0
while matched<len(pattern) and text[matched]==pattern[matched]:
    @matched+=1
return matched`,
  ],
  [
    "decodeBits",
    "text",
    ["1011"],
    11,
    "value",
    5,
    `let value=0
for(const bit of text){
  @value=2*value+Number(bit)
}
return value`,
    `value=0
for bit in text:
    @value=2*value+int(bit)
return value`,
  ],
  [
    "maxProfit",
    "prices",
    [[8, 2, 7, 5]],
    5,
    "gain",
    5,
    `let floor=prices[0], best=0
for(const price of prices){
  floor=Math.min(floor,price)
  @const gain=price-floor
  best=Math.max(best,gain)
}
return best`,
    `floor=prices[0]
best=0
for price in prices:
    floor=min(floor,price)
    @gain=price-floor
    best=max(best,gain)
return best`,
  ],
  [
    "kadane",
    "seq",
    [[-2, 5, -1, 3]],
    7,
    "suffix",
    4,
    `let best=seq[0], suffix=0
for(const item of seq){
  @suffix=Math.max(item,suffix+item)
  best=Math.max(best,suffix)
}
return best`,
    `best=seq[0]
suffix=0
for item in seq:
    @suffix=max(item,suffix+item)
    best=max(best,suffix)
return best`,
  ],
  [
    "dot",
    "xs,ys",
    [
      [2, 4],
      [6, 1],
    ],
    16,
    "product",
    12,
    `let acc=0
for(let i=0;i<xs.length;i++){
  @const product=xs[i]*ys[i]
  acc+=product
}
return acc`,
    `acc=0
for left,right in zip(xs,ys):
    @product=left*right
    acc+=product
return acc`,
  ],
  [
    "harmonicFloor",
    "limit",
    [4],
    8,
    "term",
    2,
    `let answer=0
for(let divisor=1;divisor<=limit;divisor++){
  @const term=Math.floor(limit/divisor)
  answer+=term
}
return answer`,
    `answer=0
for divisor in range(1,limit+1):
    @term=limit//divisor
    answer+=term
return answer`,
  ],
  [
    "popcount",
    "mask",
    [13],
    3,
    "bits",
    2,
    `let bits=0
while(mask){
  mask&=mask-1
  @bits+=1
}
return bits`,
    `bits=0
while mask:
    mask&=mask-1
    @bits+=1
return bits`,
  ],
  [
    "single",
    "payload",
    [[2, 8, 2]],
    8,
    "xor",
    10,
    `let xor=0
for(const value of payload){
  @xor^=value
}
return xor`,
    `xor=0
for value in payload:
    @xor^=value
return xor`,
  ],
  [
    "middlePair",
    "points",
    [[8, 1, 6, 3]],
    9,
    "middle",
    2,
    `const sorted=points.slice().sort((left,right)=>left-right)
@const middle=sorted.length/2
return sorted[middle-1]+sorted[middle]`,
    `ordered=sorted(points)
@middle=len(ordered)//2
return ordered[middle-1]+ordered[middle]`,
  ],
  [
    "countIsolated",
    "nums",
    [[3, 3, 7, 8, 8]],
    1,
    "isolated",
    1,
    `let isolated=0
for(let i=0;i<nums.length;i++){
  if(nums[i]!==nums[i-1] && nums[i]!==nums[i+1]){
    @isolated+=1
  }
}
return isolated`,
    `isolated=0
for i in range(len(nums)):
    if (i==0 or nums[i]!=nums[i-1]) and (i+1==len(nums) or nums[i]!=nums[i+1]):
        @isolated+=1
return isolated`,
  ],
  [
    "premiumItems",
    "records",
    [[{ cost: 5 }, { cost: 8 }, { cost: 12 }]],
    2,
    "valid",
    2,
    `let valid=0
for(const record of records){
  if(record.cost>=8){
    @valid+=1
  }
}
return valid`,
    `valid=0
for record in records:
    if record["cost"]>=8:
        @valid+=1
return valid`,
  ],
  [
    "counterClass",
    "steps",
    [[2, 7]],
    9,
    "current",
    9,
    `class Counter {
  constructor(){ this.amount=0 }
  add(delta){
    this.amount+=delta
    @const current=this.amount
    return current
  }
}
const counter=new Counter()
for(const step of steps) counter.add(step)
return counter.amount`,
    `class Counter:
    def __init__(self):
        self.amount=0
    def add(self,delta):
        self.amount+=delta
        @current=self.amount
        return current
counter=Counter()
for step in steps: counter.add(step)
return counter.amount`,
  ],
  [
    "twoCoins",
    "amount",
    [17],
    5,
    "fives",
    3,
    `@const fives=Math.floor(amount/5)
return fives+amount%5`,
    `@fives=amount//5
return fives+amount%5`,
  ],
  [
    "missingIndex",
    "nums",
    [[0, 3, 1]],
    2,
    "expected",
    6,
    `const size=nums.length
@let expected=size*(size+1)/2
for(const value of nums) expected-=value
return expected`,
    `size=len(nums)
@expected=size*(size+1)//2
for value in nums: expected-=value
return expected`,
  ],
  [
    "squaredDistance",
    "point",
    [[3, 4]],
    25,
    "square",
    9,
    `function norm(value){
  @const square=value*value
  return square
}
return norm(point[0])+norm(point[1])`,
    `def norm(value):
    @square=value*value
    return square
return norm(point[0])+norm(point[1])`,
  ],
  [
    "shadow",
    "seed",
    [9],
    15,
    "seed",
    6,
    `function transform(seed){
  @seed+=2
  return seed
}
return seed+transform(4)`,
    `def transform(seed):
    @seed+=2
    return seed
return seed+transform(4)`,
  ],
  [
    "oddSquares",
    "items",
    [[2, 3, 4, 5]],
    34,
    "count",
    2,
    `const odds=items.filter(item=>item%2)
@const count=odds.length
return odds.reduce((sum,item)=>sum+item*item,0)`,
    `odds=[item for item in items if item%2]
@count=len(odds)
return sum(item*item for item in odds)`,
  ],
  [
    "mergeFirst",
    "left,right",
    [
      [2, 5],
      [1, 8],
    ],
    3,
    "removed",
    1,
    `@const removed=right.shift()
left.unshift(removed)
return left.length`,
    `@removed=right.pop(0)
left.insert(0,removed)
return len(left)`,
    [[1, 2, 5], [8]],
  ],
  [
    "wrongProduct",
    "nums",
    [[2, 3, 4]],
    9,
    "total",
    5,
    `let total=0
for(const value of nums){
  @total+=value
}
return total`,
    `total=0
for value in nums:
    @total+=value
return total`,
  ],
  [
    "wrongLast",
    "entries",
    [[8, 7, 6]],
    7,
    "index",
    1,
    `@const index=entries.length-2
return entries[index]`,
    `@index=len(entries)-2
return entries[index]`,
  ],
  [
    "rejectNegative",
    "score",
    [-3],
    "negative score",
    "adjusted",
    -2,
    `@const adjusted=score+1
if(adjusted<0) throw new Error("negative score")
return adjusted`,
    `@adjusted=score+1
if adjusted<0: raise ValueError("negative score")
return adjusted`,
  ],
  [
    "rejectEmpty",
    "items",
    [[]],
    "empty bucket",
    "length",
    0,
    `@const length=items.length
if(!length) throw new Error("empty bucket")
return items[0]`,
    `@length=len(items)
if not length: raise ValueError("empty bucket")
return items[0]`,
  ],
];
