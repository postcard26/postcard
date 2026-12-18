/* Postcard · capa de datos con Supabase (único archivo que habla con el backend). */
(function(){
  const cfg=window.POSTCARD_CONFIG,BUCKET='letter-images';
  const sb=supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  const ms=t=>t?new Date(t).getTime():null;
  const rpc=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args||{});if(error)throw error;return data};
  const pub=p=>sb.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
  const uuid=()=>crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=crypto.getRandomValues(new Uint8Array(1))[0]%16;return(c==='x'?r:(r&3|8)).toString(16)});
  window.api={
    async getBox(slug){const d=await rpc('get_box',{p_slug:slug});return d?{name:d.name,style:d.style||{},createdAt:ms(d.created_at),count:d.count}:null},
    async createBox(name,slug,key,style,device,label){
      try{return await rpc('create_box',{p_name:name,p_slug:slug,p_key:key,p_style:style,p_device:device||null,p_label:label||''})}
      catch(e){if(e&&e.code==='PGRST202')return rpc('create_box',{p_name:name,p_slug:slug,p_key:key,p_style:style});throw e}
    },
    verify:(slug,key)=>rpc('verify_owner',{p_slug:slug,p_key:key}),
    linkDevice:(slug,key,device,label)=>rpc('link_device',{p_slug:slug,p_key:key,p_device:device,p_label:label||''}),
    async myBoxes(device){const d=await rpc('my_boxes',{p_device:device});return(d||[]).map(b=>({slug:b.slug,name:b.name,createdAt:ms(b.created_at),count:b.count}))},
    ownsDevice:(slug,device)=>rpc('device_owns',{p_slug:slug,p_device:device}),
    saveStyle:(slug,key,device,style)=>rpc('update_box_style',{p_slug:slug,p_style:style,p_key:key||null,p_device:device||null}),
    async meta(slug){const d=await rpc('list_letters_meta',{p_slug:slug});return(d||[]).map(l=>({id:l.id,env:l.env,createdAt:ms(l.created_at)}))},
    async letters(slug,key,device){let d;try{d=await rpc('get_letters',{p_slug:slug,p_key:key||null,p_device:device||null})}catch(e){if(e&&e.code==='PGRST202'&&key)d=await rpc('get_letters',{p_slug:slug,p_key:key});else throw e}return(d||[]).map(l=>({id:l.id,from:l.from_name,text:l.body,env:l.env,createdAt:ms(l.created_at),imgs:(l.images||[]).map(pub)}))},
    addLetter:(slug,from,text,env,imgs)=>rpc('add_letter',{p_slug:slug,p_from:from,p_body:text,p_env:env,p_images:imgs}),
    async upload(blob){const path=uuid()+'.jpg',{error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',cacheControl:'31536000'});if(error)throw error;return path},
    async settings(){const d=await rpc('get_settings');return{open_at:d.open_at,open_local:d.open_local,theme_mode:d.theme_mode,special_day:d.special_day,special_from:d.special_from,special_to:d.special_to,server_ms:ms(d.server_now)}},
    adminCheck:(email,pass)=>rpc('admin_check',{p_email:email,p_pass:pass}),
    adminSave:(email,pass,p)=>rpc('admin_set_settings',{p_email:email,p_pass:pass,p})
  };
})();
