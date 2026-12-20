const http=require('node:http'),{randomBytes}=require('node:crypto')
const rooms=new Map()
setInterval(()=>{for(const [k,r] of rooms)if(Date.now()-r.time>3600000)rooms.delete(k)},60000)
http.createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*')
 res.setHeader('Cache-Control','no-store')
 function send(x){res.end(JSON.stringify(x))}
 if(req.method!=='POST')return send({status:'Solar test'})
 try{
 let body=''
 for await(const b of req){body+=b;if(body.length>1000000)throw Error()}
 let {code,id,rev,state,action,goal,cells,mark}=JSON.parse(body)
 if(!/^[a-f0-9]{32}$/.test(id))throw Error()
 if(!code){
 if(rooms.size>=100) return send({error:'Сервер заполнен'})
 do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code))
 rooms.set(code,{players:[null,null],map:Buffer.alloc(512*512),log:[],v:0})
 }
 let r=rooms.get(code),now=Date.now()
 if(!r)return send({error:'Смена не найдена'})
 let i=r.players.findIndex(p=>p?.id===id)
 if(i<0)i=r.players.findIndex(p=>!p)
 if(i<0)i=r.players.findIndex(p=>now-p.time>12000)
 if(i<0)return send({error:'Оба места заняты'})
 r.time=now
 if(state&&(!Array.isArray(state)||state.length!==14||!state.every(Number.isFinite)))throw Error()
 if(!Array.isArray(action)||action.length!==5||!action.every(Number.isFinite))action=null
 if(!Array.isArray(goal)||goal.length!==3||!goal.every(Number.isFinite))goal=null
 r.players[i]={id,time:now,state,action,goal}
 if(Array.isArray(mark)&&mark.length===3&&mark.every(Number.isFinite))r.mark=mark
 let delta=[]
 for(let [k,v] of cells||[])if(Number.isInteger(k)&&Number.isInteger(v)&&v<=255&&v>r.map[k]){r.map[k]=v;delta.push([k,v])}
 if(delta.length){r.log.push(delta);r.v++;if(r.log.length>60)r.log.shift()}
 let other=r.players[1-i],full=!Number.isInteger(rev)||rev<r.v-r.log.length||rev>r.v
 send({code,i,goal:other?.goal,action:other?.action,peer:other&&now-other.time<5000?other.state:null,mark:r.mark,rev:r.v,...(full?{mask:r.map.toString('base64')}:{delta:r.log.slice(rev-r.v+r.log.length).flat()})})
 }catch{send({error:'Ошибка запроса'})}
}).listen(process.env.PORT||8787,'0.0.0.0')
