// Screen previews stay offline except the geographic itinerary fixture and explicit place search.
(() => {
  const liveConfig={...window.REEL_MAPS_CONFIG,mode:'auto',tourismEndpoint:''};
  window.ReelEnablePlaceSearch=()=>{window.REEL_MAPS_CONFIG={...liveConfig};};
  if(new URLSearchParams(location.search).get('maps')==='live'||window.ReelStatePreview?.fixture?.globalTrips){
    window.ReelEnablePlaceSearch();
  }else{
    window.REEL_MAPS_CONFIG={...liveConfig,apiKey:'',mode:'review'};
  }
})();
