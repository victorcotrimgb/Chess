(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const install=$('installApp'),update=$('updateApp'),status=$('pwaStatus'),dialog=$('installDialog');
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let installPrompt=null,registration=null,ready=false,reloading=false,installed=false,failed=false;
  function showState(){
    if(standalone()||installed)install.hidden=true;
    else install.hidden=false;
    if(ready)status.textContent=navigator.onLine?'Pronto para jogar offline':'Jogando offline';
    else if(failed)status.textContent='Modo offline ainda indisponível';
    else status.textContent=navigator.onLine?'Preparando modo offline…':'Sem conexão';
  }
  function showUpdate(){update.hidden=!(registration?.waiting&&navigator.serviceWorker.controller);}
  window.addEventListener('online',showState);
  window.addEventListener('offline',showState);
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;showState()});
  window.addEventListener('appinstalled',()=>{installed=true;installPrompt=null;showState();if(dialog.open)dialog.close()});
  install.onclick=async()=>{
    if(installPrompt){
      const prompt=installPrompt;installPrompt=null;
      try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){installed=true;showState()}}
      catch(_){dialog.showModal()}
    }else dialog.showModal();
  };
  update.onclick=()=>{
    if(registration?.waiting){reloading=true;update.disabled=true;update.textContent='Atualizando…';registration.waiting.postMessage({type:'SKIP_WAITING'});}
  };
  if('serviceWorker' in navigator&&window.isSecureContext){
    navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='CACHE_ERROR'){console.warn('Cache do xadrez:',e.data.message);failed=true;showState()}});
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      ready=true;showState();showUpdate();
      if(reloading)location.reload();
    });
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      registration=reg;showUpdate();
      function observe(worker){if(!worker)return;worker.addEventListener('statechange',()=>{
        if(worker.state==='installed')showUpdate();
        if(worker.state==='redundant'&&!navigator.serviceWorker.controller&&!reg.active){failed=true;showState()}
      })}
      observe(reg.installing);
      reg.addEventListener('updatefound',()=>observe(reg.installing));
      navigator.serviceWorker.ready.then(()=>{ready=true;failed=false;showState();showUpdate()});
      // Check for updates from time to time, without disturbing a game.
      let lastCheck=Date.now();
      document.addEventListener('visibilitychange',()=>{
        if(document.visibilityState==='visible'&&navigator.onLine&&Date.now()-lastCheck>15*60*1000){lastCheck=Date.now();reg.update().catch(()=>{})}
      });
      setTimeout(()=>{if(!ready){failed=true;showState()}},20000);
    }).catch(error=>{console.warn('Registro offline:',error.message);failed=true;showState()});
  }else{failed=true;showState()}
  showState();
})();
