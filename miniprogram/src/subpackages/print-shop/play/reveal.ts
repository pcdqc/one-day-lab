type Timer=ReturnType<typeof setTimeout>;
type Host={current:()=>boolean;render:(progress:number,ack:()=>void)=>void;finish:(degraded:boolean)=>void;now:()=>number};

// One frame submission at a time. The watchdog also bounds a missing layout,
// scroll or view acknowledgement; it never authorizes a stale page to finish.
export function printReveal(host:Host) {
  let frame:Timer|null=null,watch:Timer|null=null,done=false,started=false,start=0,elapsed=0;
  const clear=()=>{if(frame!==null)clearTimeout(frame);if(watch!==null)clearTimeout(watch);frame=watch=null;};
  const current=()=>!done&&host.current();
  const complete=(degraded=false)=>{if(!current())return;done=true;clear();host.finish(degraded);};
  const submit=(p:number,ack:()=>void)=>{
    if(!current())return;let accepted=false;
    try{host.render(p,()=>{if(accepted||!current())return;accepted=true;ack();});}catch{complete(true);}
  };
  const queue=()=>{
    if(!current())return;
    try{frame=setTimeout(()=>{frame=null;if(!current())return;
      elapsed=Math.max(elapsed,host.now()-start);
      if(!Number.isFinite(elapsed)){complete(true);return;}
      const p=Math.min(1,elapsed/420);submit(p,()=>{if(p===1)complete();else queue();});
    },16);}catch{complete(true);}
  };
  try{watch=setTimeout(()=>complete(true),1500);}catch{complete(true);}
  return {start(){if(started||!current())return;started=true;submit(0,()=>{start=host.now();queue();});},complete,
    cancel(){done=true;clear();}};
}
