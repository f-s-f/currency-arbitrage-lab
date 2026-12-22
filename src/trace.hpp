#pragma once
// B13 | STL, C++11. Input: N M, currency codes, M quotes, start capital K fee.
// Each directed quote is "from to rate feePercent". Indices in output are 0-based.
#include <iostream>
#include <vector>
#include <algorithm>
#include <unordered_map>
#include <set>
#include <queue>
#include <stack>
#include <limits>
#include <cmath>
#include <iomanip>
#include <stdexcept>
#include <string>
#include <sstream>
#include <locale>
namespace trace {
using namespace std;
using Real = long double;
const Real NEG = -numeric_limits<Real>::infinity();
struct Edge {int from,to; Real gain;};
struct State {Real score; int edge;};
void check(bool ok) { if(!ok) throw invalid_argument("Invalid graph, condition or number"); }
Real number(Real lower,Real upper) {
    Real v; check(bool(cin>>v) && isfinite(v) && lower<=v && v<=upper); return v;
}
struct Graph {
    int n, source, k;
    Real amount, fee;
    vector<Edge> edges;
    vector<vector<int>> adj, incoming;
    unordered_map<string,int> index;
    int readNode() const {
        string u; check(bool(cin>>u)&&index.count(u)); return index.at(u);
    }
    void read(){
        int m;
        check(bool(cin>>n>>m)&&n>=1&&n<=100&&m>=0&&m<=n*n);
        adj.resize(n); incoming.resize(n);
        for(int i=0;i<n;i++){
            string u; check(bool(cin>>u)&&!u.empty());

            check(index.emplace(u,i).second);
        }
        set<pair<int,int>> unique;
        for(int i=0;i<m;i++){
            int a=readNode(); int b=readNode();
            check(unique.emplace(a,b).second);
            Real quote=number(numeric_limits<Real>::denorm_min(),numeric_limits<Real>::max()),cost=number(0,nextafter(100.0L,0.0L));
            edges.push_back({a,b,log(quote)+log1p(-cost/100)});
            adj[a].push_back(i); incoming[b].push_back(a);
        }
        source=readNode(); amount=number(numeric_limits<Real>::denorm_min(),numeric_limits<Real>::max());
        check(bool(cin>>k)&&k>=1&&k<=100);
        fee=number(0,nextafter(100.0L,0.0L));
        string extra; check(!(cin>>extra));
        for(auto& e:edges) e.gain+=log1p(-fee/100);
    }
};
// A vertex can lie on a round trip iff it shares the source's SCC.
struct Tarjan {
    const Graph& g;
    vector<int> order,low,part;
    stack<int> active;
    int clock=0, parts=0;
    explicit Tarjan(const Graph& graph):g(graph),order(g.n,-1),low(g.n),part(g.n,-1){
        for(int v=0;v<g.n;v++) if(order[v]<0) visit(v);
    }
    void visit(int u){
        order[u]=low[u]=clock++; active.push(u);
        for(int i:g.adj[u]){
            int v=g.edges[i].to;
            if(order[v]<0){visit(v);low[u]=min(low[u],low[v]);}
            else if(part[v]==-1)low[u]=min(low[u],order[v]);
        }
        if(low[u]==order[u]){
            for(;;){int v=active.top();active.pop();part[v]=parts;if(v==u)break;}
            parts++;
        }
    }
};
vector<int> returnDistance(const Graph& g){
    vector<int> d(g.n,g.n+1);
    queue<int> q; d[g.source]=0;q.push(g.source);
    while(!q.empty()){
        int v=q.front();q.pop();
        for(int u:g.incoming[v])if(d[u]>g.n){d[u]=d[v]+1;q.push(u);}
    }
    return d;
}
vector<int> bestReturn(const Graph& g,int& scans,int& pruned,int& updates){
    const Tarjan scc(g);
    auto distance=returnDistance(g);
    vector<vector<State>> dp(g.k+1,vector<State>(g.n,{NEG,-1}));
    dp[0][g.source]={0,-1};
    Real best=NEG; int winner=0;
    // Nodes in layer t may only be reached from layer t-1.
    // No "wait" edge. Select a positive step count even when every return loses.
    for(int t=1;t<=g.k;t++){
        for(int u=0;u<g.n;u++){
            if(dp[t-1][u].score==NEG) continue;
            for(int id:g.adj[u]){
                scans++;
                const auto &e=g.edges[id];
                if(scc.part[e.to]!=scc.part[g.source]||distance[e.to]>g.k-t){pruned++;continue;}
                Real candidate=dp[t-1][u].score+e.gain;
                auto &next=dp[t][e.to];
                if(candidate>next.score){next={candidate,id};updates++;}
            }
        }
        Real score=dp[t][g.source].score;
        if(score>best+1e-15L){winner=t;best=score;}
    }
    int v=g.source;
    vector<int> path;
    for(int t=winner;t>0;t--){
        int id=dp[t][v].edge;check(id>=0);path.push_back(id);v=g.edges[id].from;
    }
    check(v==g.source);
    reverse(path.begin(),path.end());
    return path;
}
}
