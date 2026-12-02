// Original village river material's world-space light field, clipped with its
// wet-bank and exposed-stone mask before it reaches the main scene canvas.
export const RIVER_BOUNDS=[-2750,620,5500,1875];
const STONES=[[-465,804,.24,.37,0],[-520,862,.13,.18,.9],[440,1010,.30,.43,.5],[518,970,.12,.16,0],[-1315,899,.25,.31,.8]];

export function createRiverSurface(){
  const surface=document.createElement('canvas');
  const g=surface.getContext('2d');
  let lastFrame=-1;
  return function render(atlas,time){
    if(!atlas||!g)return null;
    const frame=Math.floor(time*22);
    if(frame===lastFrame)return surface;
    lastFrame=frame;
    const w=atlas.naturalWidth,h=atlas.naturalHeight/2;
    if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
    const [left,top,span,depth]=RIVER_BOUNDS,kx=w/span,ky=h/depth;
    // The native shader samples (worldX / 125 - seconds * .21).
    const shift=((frame/22)*26.25*kx)%(w/2);
    g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);
    for(const x of [shift-w,shift])g.drawImage(atlas,0,0,w,h,x,0,w,h);
    const phase=frame/22*1.9;
    g.lineCap='round';
    for(const [x,y,rx,ry,offset] of STONES){
      for(const edge of [-1,1]){
        let previous=null;
        for(let sample=0;sample<=10;sample++){
          const tail=sample*.053,spread=rx*.85+tail*.32+.021*Math.sin(tail*7-phase-offset);
          const px=(x+(ry*.45+tail)*125-left)*kx,py=(y+edge*spread*125-top)*ky;
          if(previous){
            const ripple=.25+.75*Math.max(0,Math.min(1,(Math.sin(tail*16+phase+offset+edge*2.1)+.4)/1.15));
            g.strokeStyle='rgba(194,220,205,'+(.36*ripple*Math.sin(Math.PI*sample/11))+')';
            g.lineWidth=Math.max(.8,.022*125*ky*1.7);g.beginPath();g.moveTo(...previous);g.lineTo(px,py);g.stroke();
          }
          previous=[px,py];
        }
      }
    }
    g.globalCompositeOperation='destination-in';g.drawImage(atlas,0,h,w,h,0,0,w,h);
    g.globalCompositeOperation='source-over';
    return surface;
  };
}
