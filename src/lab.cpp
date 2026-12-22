#include "trace.hpp"
using namespace trace;
void solve(const Graph& g){
    int scans=0,pruned=0,updates=0;
    auto path=bestReturn(g,scans,pruned,updates);
    const Tarjan scc(g);
    bool winner=!path.empty();
    Real best=0;
    for(int id:path) best+=g.edges[id].gain;
    cout<<setprecision(numeric_limits<Real>::max_digits10)<<"{\"path\":[";
    for(size_t i=0;i<path.size();++i) cout<<(i?",":"")<<path[i];
    cout<<"],\"logGain\":";
    if(winner)cout<<best;else cout<<"null";
    cout<<",\"profitable\":"<<(winner&&best>log1p(1e-10L)?"true":"false")
        <<",\"scans\":"<<scans<<",\"pruned\":"<<pruned<<",\"updates\":"<<updates
        <<",\"groups\":"<<scc.parts<<",\"amount\":";
    if(winner&&isfinite(g.amount*exp(best))&&g.amount*exp(best)>0)
        cout<<'"'<<g.amount*exp(best)<<'"';
    else cout<<"null";
    cout<<"}\n";
}
int main(){
    ios::sync_with_stdio(false);cin.tie(nullptr);
    try{Graph g;g.read();solve(g);return 0;}
    catch(const exception& e){cerr<<e.what()<<'\n';return 2;}
}

