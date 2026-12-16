/* TechnWatt — éditeur de cadrage des photos pour Sveltia CMS */
(function () {
  const React = CMS.React;
  const h = React.createElement;
  const useRef = React.useRef;
  const useState = React.useState;
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const asArray = (v) => Array.isArray(v) ? v : (v && typeof v.toJS === 'function' ? v.toJS() : []);

  function PhotoCard(props) {
    const item = props.item, index = props.index, drag = useRef(null);
    const src = String(item.src || '');
    const asset = props.getAsset ? props.getAsset(src) : null;
    const url = (asset && asset.url) || (/^(https?:|blob:)/i.test(src) ? src : '/' + src.replace(/^\/+/, ''));
    const x = clamp(item.x == null ? 50 : item.x), y = clamp(item.y == null ? 50 : item.y);
    const fit = item.fit === 'contain' ? 'contain' : 'cover', bg = item.bg || '#ffffff';
    const onDown = (e) => { if (fit !== 'cover') return; drag.current = {x:e.clientX,y:e.clientY}; if(e.currentTarget.setPointerCapture)e.currentTarget.setPointerCapture(e.pointerId); };
    const onMove = (e) => {
      if (!drag.current || fit !== 'cover') return;
      const rect=e.currentTarget.getBoundingClientRect(), dx=e.clientX-drag.current.x, dy=e.clientY-drag.current.y;
      drag.current={x:e.clientX,y:e.clientY};
      if(dx||dy) props.update(index,{x:clamp(x-dx*100/Math.max(rect.width,1)),y:clamp(y-dy*100/Math.max(rect.height,1))});
    };
    const stop = () => { drag.current=null; };
    return h('article',{style:{border:'1px solid #d8dce2',borderRadius:12,padding:14,background:'#fff',display:'flex',flexDirection:'column',gap:10,minWidth:0}},
      h('div',{style:{fontSize:12,color:'#596273',overflowWrap:'anywhere'}},src.split('/').pop()),
      h('div',{style:{height:170,width:'100%',overflow:'hidden',borderRadius:8,background:bg,position:'relative'}},
        h('img',{src:url,alt:'',draggable:false,onPointerDown:onDown,onPointerMove:onMove,onPointerUp:stop,onPointerCancel:stop,style:{width:'100%',height:'100%',display:'block',objectFit:fit,objectPosition:x+'% '+y+'%',background:bg,cursor:fit==='cover'?'grab':'default',touchAction:'none',userSelect:'none'}}),
        fit==='cover'?h('span',{style:{position:'absolute',left:8,bottom:7,background:'rgba(0,0,0,.62)',color:'#fff',fontSize:11,padding:'3px 7px',borderRadius:5,pointerEvents:'none'}},'Faites glisser la photo'):null
      ),
      h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}},
        h('label',{style:{fontSize:12,color:'#46505e'}},'Horizontal · '+x+'%',h('input',{type:'range',min:0,max:100,value:x,'aria-label':'Position horizontale',onChange:e=>props.update(index,{x:clamp(e.target.value)}),style:{width:'100%'}})),
        h('label',{style:{fontSize:12,color:'#46505e'}},'Vertical · '+y+'%',h('input',{type:'range',min:0,max:100,value:y,'aria-label':'Position verticale',onChange:e=>props.update(index,{y:clamp(e.target.value)}),style:{width:'100%'}}))
      ),
      h('div',{style:{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}},
        h('label',{style:{fontSize:12,display:'flex',alignItems:'center',gap:6,color:'#46505e'}},'Affichage',
          h('select',{value:fit,onChange:e=>props.update(index,{fit:e.target.value}),style:{padding:6,border:'1px solid #cbd1d9',borderRadius:6,background:'#fff'}},
            h('option',{value:'cover'},'Recadrer'),h('option',{value:'contain'},'Afficher toute l’image')
          )
        ),
        fit==='contain'?h('label',{style:{fontSize:12,display:'flex',alignItems:'center',gap:5,color:'#46505e'}},'Fond',h('input',{type:'color',value:bg,onChange:e=>props.update(index,{bg:e.target.value})})):null,
        h('button',{type:'button',onClick:()=>props.update(index,{x:50,y:50}),style:{marginLeft:'auto',border:'1px solid #cbd1d9',background:'#f7f8fa',borderRadius:7,padding:'7px 10px',cursor:'pointer'}},'Recentrer'),
        h('button',{type:'button',onClick:()=>props.remove(index),title:'Retirer ce réglage',style:{border:'1px solid #e1b5b5',background:'#fff7f7',color:'#9b3030',borderRadius:7,padding:'7px 10px',cursor:'pointer'}},'Retirer')
      )
    );
  }

  function ImageFocusControl(props) {
    const stateQuery=useState(''), query=stateQuery[0], setQuery=stateQuery[1];
    const stateBusy=useState(false), busy=stateBusy[0], setBusy=stateBusy[1];
    const items=asArray(props.value);
    const update=(index,patch)=>props.onChange(items.map((item,i)=>i===index?Object.assign({},item,patch):item));
    const remove=(index)=>props.onChange(items.filter((_,i)=>i!==index));
    const add=async()=>{
      if(busy||!props.pickFile)return;
      setBusy(true);
      try{
        const picked=await props.pickFile({kind:'image',multiple:true,accept:'image/*'});
        if(!picked)return;
        const selected=Array.isArray(picked)?picked:[picked], next=items.slice();
        selected.forEach(file=>{
          const src=String(file.value||'').replace(/^\/+/,'');
          if(/^img\//i.test(src)&&!next.some(item=>item.src===src))next.push({src:src,x:50,y:50,fit:'cover'});
        });
        props.onChange(next);
      }catch(error){window.alert('Impossible d’ouvrir la médiathèque : '+(error.message||error));}
      finally{setBusy(false);}
    };
    const q=query.trim().toLocaleLowerCase('fr');
    const visible=items.map((item,index)=>({item,index})).filter(row=>!q||String(row.item.src||'').toLocaleLowerCase('fr').includes(q));
    return h('div',{id:props.forID,style:{display:'flex',flexDirection:'column',gap:14}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('button',{type:'button',disabled:busy,onClick:add,style:{border:0,borderRadius:8,background:'#137a43',color:'#fff',padding:'10px 14px',fontWeight:600,cursor:'pointer'}},busy?'Ouverture…':'Ajouter des photos depuis la médiathèque'),
        h('span',{style:{fontSize:12,color:'#596273'}},items.length+' photo'+(items.length>1?'s':'')+' dans la liste')
      ),
      h('p',{style:{fontSize:13,color:'#596273',margin:0}},'Faites glisser chaque photo dans son aperçu ou utilisez les curseurs. Le cadrage est enregistré sans modifier le fichier original. « Recentrer » remet la photo au centre.'),
      h('input',{type:'search',placeholder:'Rechercher une photo par son nom…',value:query,onChange:e=>setQuery(e.target.value),style:{padding:10,border:'1px solid #cbd1d9',borderRadius:8,maxWidth:420,width:'100%'}}),
      h('div',{style:{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))',gap:14}},
        visible.map(row=>h(PhotoCard,{key:row.item.src,item:row.item,index:row.index,getAsset:props.getAsset,update:update,remove:remove}))
      ),
      visible.length===0?h('p',{style:{color:'#596273'}},'Aucune photo ne correspond à cette recherche.'):null
    );
  }

  CMS.registerFieldType('imageFocusList',ImageFocusControl);
  CMS.init();
})();