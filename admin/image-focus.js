/* TechnWatt — éditeur de cadrage des photos pour Sveltia CMS */
(function () {
  const React = CMS.React;
  const h = React.createElement;
  const useRef = React.useRef;
  const clamp = (n, min=0, max=100) => Math.max(min, Math.min(max, Math.round(Number(n) || 0)));
  const asArray = (v) => Array.isArray(v) ? v : (v && typeof v.toJS === 'function' ? v.toJS() : []);
  const panel = {background:'var(--surface-soft, #f7f8fa)',border:'1px solid #e1e4e9',borderRadius:9,padding:9,minWidth:0};
  const previewImg = (item) => ({
    width:'100%',height:'100%',display:'block',objectFit:item.fit==='contain'?'contain':'cover',
    objectPosition:clamp(item.x==null?50:item.x)+'% '+clamp(item.y==null?50:item.y)+'%',
    background:item.bg||'var(--surface, #fff)',scale:String(Math.max(100,Math.min(300,Number(item.zoom)||100))/100),
    transformOrigin:'center center'
  });
  function Sample(props) {
    const item=props.item, title=props.title, ratio=props.ratio;
    return h('div',{style:{minWidth:0,gridColumn:props.col||'auto',gridRow:props.row||'auto'}},
      h('div',{style:{fontSize:11,fontWeight:600,color:'var(--muted, #536071)',marginBottom:5}},title),
      h('div',{style:{width:'100%',aspectRatio:ratio,overflow:'hidden',borderRadius:7,background:item.bg||'#e8ebef',position:'relative',border:'1px solid #d5dae1'}},
        h('img',{src:props.url,alt:'',draggable:false,style:previewImg(item)}),
        h('span',{style:{position:'absolute',right:5,bottom:5,background:'rgba(0,0,0,.62)',color:'var(--surface, #fff)',fontSize:9,padding:'2px 5px',borderRadius:4}},item.zoom>100?'×'+(item.zoom/100).toFixed(1):'100 %')
      )
    );
  }
  function PreviewPanel(props) {
    const item=props.item,url=props.url;
    return h('div',{style:{...panel,display:'flex',flexDirection:'column',gap:12}},
      h('div',{style:{fontWeight:700,fontSize:13,color:'var(--text, #273243)'}},'Aperçu dans les tuiles du site'),
      h('div',null,
        h('div',{style:{fontSize:12,fontWeight:700,marginBottom:7,color:'var(--text, #263445)'}},'Ordinateur'),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:7,alignItems:'start'}},
          h(Sample,{item,url,title:'Tuile standard',ratio:'1.38 / 1'}),
          h(Sample,{item,url,title:'Tuile large · 2 × 1',ratio:'2.80 / 1',col:'span 2'})
        )
      ),
      h('div',{style:{borderTop:'1px solid #e1e4e9',paddingTop:10}},
        h('div',{style:{fontSize:12,fontWeight:700,marginBottom:7,color:'var(--text, #263445)'}},'Mobile'),
        h('div',{style:{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:7,alignItems:'start'}},
          h(Sample,{item,url,title:'Tuile standard',ratio:'1.74 / 1'}),
          h(Sample,{item,url,title:'Tuile large · 2 × 1',ratio:'3.49 / 1',col:'span 2'})
        )
      )
    );
  }
    function PhotoCard(props) {
    const item=props.item,index=props.index,drag=useRef(null);
    const src=String(item.src||'');
    const asset=props.getAsset?props.getAsset(src):null;
    const url=(asset&&asset.url)||(/^(https?:|blob:)/i.test(src)?src:'/'+src.replace(/^\/+/, ''));
    const x=clamp(item.x==null?50:item.x),y=clamp(item.y==null?50:item.y);
    const fit=item.fit==='contain'?'contain':'cover',zoom=clamp(item.zoom==null?100:item.zoom,100,300),bg=item.bg||'var(--surface, #ffffff)';
    const onDown=e=>{drag.current={x:e.clientX,y:e.clientY};if(e.currentTarget.setPointerCapture)e.currentTarget.setPointerCapture(e.pointerId);};
    const onMove=e=>{
      if(!drag.current)return;
      const rect=e.currentTarget.getBoundingClientRect(),dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;
      drag.current={x:e.clientX,y:e.clientY};
      if(dx||dy)props.update(index,{x:clamp(x-dx*100/Math.max(rect.width,1)),y:clamp(y-dy*100/Math.max(rect.height,1))});
    };
    const stop=()=>{drag.current=null;};
    return h('article',{className:'image-focus-card',style:{border:'1px solid #d8dce2',borderRadius:12,padding:14,background:'var(--surface, #fff)',display:'block',minWidth:0,width:'100%',boxSizing:'border-box'}},
      h('div',{style:{display:'flex',flexDirection:'column',gap:9,minWidth:0}},
        h('div',{style:{fontSize:12,fontWeight:700,color:'var(--text, #273243)',overflowWrap:'anywhere'}},src.split('/').pop()),
        h('div',{style:{width:'100%',aspectRatio:'1.18 / 1',overflow:'hidden',borderRadius:8,background:bg,position:'relative',border:'1px solid #e1e4e9'}},
          h('img',{src:url,alt:'',draggable:false,onPointerDown:onDown,onPointerMove:onMove,onPointerUp:stop,onPointerCancel:stop,style:{...previewImg(item),cursor:'grab',touchAction:'none',userSelect:'none'}}),
          h('span',{style:{position:'absolute',left:7,bottom:7,background:'rgba(0,0,0,.65)',color:'var(--surface, #fff)',fontSize:10,padding:'3px 6px',borderRadius:4,pointerEvents:'none'}},'Déplacer la photo')
        ),
        h('div',{style:{display:'grid',gridTemplateColumns:'1fr 1fr',gap:9}},
          h('label',{style:{fontSize:11,color:'var(--muted, #46505e)'}},'Horizontal · '+x+'%',h('input',{type:'range',min:0,max:100,value:x,'aria-label':'Position horizontale',onChange:e=>props.update(index,{x:clamp(e.target.value)}),style:{width:'100%'}})),
          h('label',{style:{fontSize:11,color:'var(--muted, #46505e)'}},'Vertical · '+y+'%',h('input',{type:'range',min:0,max:100,value:y,'aria-label':'Position verticale',onChange:e=>props.update(index,{y:clamp(e.target.value)}),style:{width:'100%'}}))
        ),
        h('label',{style:{fontSize:12,color:'var(--muted, #46505e)',display:'block'}},'Zoom · '+zoom+' %',h('input',{type:'range',min:100,max:300,step:5,value:zoom,onChange:e=>props.update(index,{zoom:clamp(e.target.value,100,300)}),style:{width:'100%'}})),
        h('div',{style:{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}},
          h('label',{style:{fontSize:12,display:'flex',alignItems:'center',gap:6,color:'var(--muted, #46505e)'}},'Affichage',
            h('select',{value:fit,onChange:e=>props.update(index,{fit:e.target.value}),style:{padding:6,border:'1px solid #cbd1d9',borderRadius:6,background:'var(--surface, #fff)'}},
              h('option',{value:'cover'},'Recadrer'),h('option',{value:'contain'},'Afficher toute l’image')
            )
          ),
          fit==='contain'?h('label',{style:{fontSize:12,display:'flex',alignItems:'center',gap:5,color:'var(--muted, #46505e)'}},'Fond',h('input',{type:'color',value:bg,onChange:e=>props.update(index,{bg:e.target.value})})):null
        ),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
          h('button',{type:'button',onClick:()=>props.update(index,{x:50,y:50,zoom:100}),style:{border:'1px solid #cbd1d9',background:'var(--surface-soft, #f7f8fa)',borderRadius:7,padding:'7px 10px',cursor:'pointer'}},'Recentrer / réinitialiser le zoom'),
          h('button',{type:'button',onClick:()=>props.remove(index),title:'Retirer ce réglage',style:{border:'1px solid #e1b5b5',background:'#fff7f7',color:'#9b3030',borderRadius:7,padding:'7px 10px',cursor:'pointer'}},'Retirer')
        )
      ),
    );
  }
  function ImageFocusPreview(props) {
    const items=asArray(props.value);
    return h('div',{style:{display:'flex',flexDirection:'column',gap:16,padding:8,minWidth:0}},
      h('div',{style:{fontSize:13,fontWeight:700,color:'var(--text, #273243)'}},'Aperçu des photos · '+items.length),
      items.map((item,index)=>{
        const src=String(item.src||'');
        const asset=props.getAsset?props.getAsset(src):null;
        const url=(asset&&asset.url)||(/^(https?:|blob:)/i.test(src)?src:'/'+src.replace(/^\/+/, ''));
        return h('section',{key:src||index,style:{border:'1px solid #d8dce2',borderRadius:10,padding:12,background:'var(--surface, #fff)',minWidth:0}},
          h('div',{style:{fontSize:12,fontWeight:700,color:'var(--text, #273243)',marginBottom:9,overflowWrap:'anywhere'}},src.split('/').pop()||'Photo '+(index+1)),
          h(PreviewPanel,{item,url})
        );
      }),
      items.length===0?h('p',{style:{color:'var(--muted, #596273)'}},'Aucune photo à prévisualiser.'):null
    );
  }
  function ImageFocusControl(props) {
    const [query,setQuery]=React.useState('');
    const [sortMode,setSortMode]=React.useState('date');
    const [busy,setBusy]=React.useState(false);
    const items=asArray(props.value);
    const update=(index,patch)=>props.onChange(items.map((item,i)=>i===index?Object.assign({},item,patch):item));
    const remove=index=>props.onChange(items.filter((_,i)=>i!==index));
    const add=async()=>{
      if(busy||!props.pickFile)return;
      setBusy(true);
      try{
        const picked=await props.pickFile({kind:'image',multiple:true,accept:'image/*'});
        if(!picked)return;
        const selected=Array.isArray(picked)?picked:[picked],next=items.slice();
        selected.forEach(file=>{const src=String(file.value||'').replace(/^\/+/, '');if(/^img\//i.test(src)&&!next.some(item=>item.src===src))next.push({src,x:50,y:50,fit:'cover',zoom:100});});
        props.onChange(next);
      }catch(error){window.alert('Impossible d’ouvrir la médiathèque : '+(error.message||error));}
      finally{setBusy(false);}
    };
    const q=query.trim().toLocaleLowerCase('fr');
    const assetDate=(item)=>{
      let asset={};
      try{asset=props.getAsset?props.getAsset(item.src)||{}:{};}catch(_){}
      const value=asset.commitDate||asset.date||asset.lastModified||item.commitDate||item.date||'';
      if(value instanceof Date)return value.getTime();
      if(typeof value==='number')return value<1e12?value*1000:value;
      const parsed=Date.parse(value);
      return Number.isFinite(parsed)?parsed:0;
    };
    const visible=items.map((item,index)=>({item,index})).filter(row=>!q||String(row.item.src||'').toLocaleLowerCase('fr').includes(q));
    visible.sort((a,b)=>{
      const nameA=String(a.item.src||'').split('/').pop()||'';
      const nameB=String(b.item.src||'').split('/').pop()||'';
      const byName=()=>nameA.localeCompare(nameB,'fr',{numeric:true,sensitivity:'base'});
      if(sortMode==='name')return byName();
      const dateDiff=assetDate(b.item)-assetDate(a.item);
      return dateDiff||byName();
    });
    const sortButton=(mode,label)=>h('button',{type:'button','aria-pressed':sortMode===mode,onClick:()=>setSortMode(mode),style:{appearance:'none',border:'2px solid '+(sortMode===mode?'var(--accent, #08783e)':'var(--muted, #64748b)'),background:sortMode===mode?'var(--accent, #08783e)':'var(--surface, #ffffff)',color:sortMode===mode?'var(--surface, #ffffff)':'var(--text, #172033)',borderRadius:8,padding:'9px 13px',fontWeight:700,fontSize:13,cursor:'pointer',minHeight:40,boxShadow:sortMode===mode?'0 0 0 2px rgba(8,120,62,.18)':'none'}},label);
    return h('div',{id:props.forID,style:{display:'flex',flexDirection:'column',gap:14}},
      h('div',{style:{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}},
        h('button',{type:'button',disabled:busy,onClick:add,style:{border:0,borderRadius:8,background:'var(--accent, #137a43)',color:'var(--surface, #fff)',padding:'10px 14px',fontWeight:600,cursor:'pointer'}},busy?'Ouverture…':'Ajouter des photos depuis la médiathèque'),
        h('span',{style:{fontSize:12,color:'var(--muted, #596273)'}},items.length+' photo'+(items.length>1?'s':'')+' dans la liste')
      ),
      h('p',{style:{fontSize:13,color:'var(--muted, #596273)',margin:0}},'Toutes les photos présentes dans la médiathèque sont listées. Déplacez la photo, ajustez son zoom et vérifiez le résultat dans les formats ordinateur et mobile. Le fichier original n’est jamais modifié.'),
      h('div',{style:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}},
        h('input',{type:'search',placeholder:'Rechercher une photo par son nom…',value:query,onChange:e=>setQuery(e.target.value),style:{padding:10,border:'2px solid #64748b',borderRadius:8,maxWidth:420,width:'100%',background:'var(--surface, #ffffff)',color:'var(--text, #172033)',fontSize:14}}),
        h('div',{style:{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap'}},
          h('span',{style:{fontSize:13,fontWeight:700,color:'var(--text, #172033)'}},'Trier par :'),
          sortButton('date','Date · plus récentes'),
          sortButton('name','Nom · A à Z')
        )
      ),
      h('div',{style:{display:'flex',flexDirection:'column',gap:12}},
        visible.map(row=>h(PhotoCard,{key:row.item.src,item:row.item,index:row.index,getAsset:props.getAsset,update,remove}))
      ),
      visible.length===0?h('p',{style:{color:'var(--muted, #596273)'}},'Aucune photo ne correspond à cette recherche.'):null,
      h('style',null,'.image-focus-card{width:100%;max-width:none!important}')
    );
  }
  CMS.registerFieldType('imageFocusList',ImageFocusControl,ImageFocusPreview);
  CMS.init();
})();
