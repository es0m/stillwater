const loader=document.getElementById('loading');
const status=document.getElementById('load-status');
document.getElementById('loading-retry').onclick=()=>location.reload();

async function start(){
  loader.dataset.stage='world';
  status.textContent='Charting the lakebed and carving cave passages...';
  // Let the self-contained loading screen paint before procedural generation blocks the main thread.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  try{
    await import('./main.js');
  }catch(error){
    if(!document.getElementById('loading'))return;
    loader.dataset.stage='error';
    status.textContent='The lake could not be prepared. Check your connection and try again.';
    document.getElementById('loading-retry').hidden=false;
    console.error(error);
  }
}
start();
