/* Original Broch wordmark, warm khaki lettering, and an edge-to-edge brown texture. */
(function () {
  'use strict';
  const load = src => new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = src; });
  async function render() {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load("30px 'Schadow'"), document.fonts.load("500 44px 'Teko'")
    ]);
    if (!document.fonts.check("30px 'Schadow'") || !document.fonts.check("500 44px 'Teko'")) throw new Error('Approved brand font unavailable');
    const [texture, wordmark] = await Promise.all([
      load('/assets/qr/broch-qr-texture.png'), load('/assets/brand/logo-light.svg')
    ]);
    const card=document.createElement('canvas'); card.width=1400;card.height=800;
    const c=card.getContext('2d');
    c.beginPath();c.roundRect(0,0,1400,800,52);c.clip();
    c.fillStyle='#4C4037';c.fillRect(0,0,1400,800);
    const scale=Math.max(1400/texture.width,800/texture.height);
    c.drawImage(texture,(1400-texture.width*scale)/2,(800-texture.height*scale)/2,texture.width*scale,texture.height*scale);
    // Two equal 600px columns, 70px outer margins, and a 60px gutter.
    const left=370,right=1030,qrX=730,qrY=48,qrSize=600;
    c.textAlign='center';c.fillStyle='#E5D8BF';
    c.save();c.translate(0,16);
    c.drawImage(wordmark,left-285,110,570,570*wordmark.height/wordmark.width);
    c.font="30px 'Schadow'";
    const caption='MADE IN THE RIO GRANDE VALLEY',spacing=1.5;
    const captionWidth=c.measureText(caption).width+spacing*(caption.length-1);
    c.save();c.textAlign='left';let pen=left-captionWidth/2;
    for(const letter of caption){c.fillText(letter,pen,414);pen+=c.measureText(letter).width+spacing;}
    c.restore();
    // The Facebook banner's Schadow service line, framed by paired gold rules.
    c.fillStyle='#FFF8F0';
    c.font="36px 'Schadow'";
    c.fillText('EMBROIDERY · PRINTING · ENGRAVING',left,504);
    c.strokeStyle='#C7A87A';c.lineWidth=6;c.lineCap='round';
    for(const y of [450,530]){
      c.beginPath();c.moveTo(left-260,y);c.lineTo(left+260,y);c.stroke();
    }
    c.fillStyle='#E5D8BF';
    c.font="500 46px 'Teko'";c.fillText('(956) 225-5859',left,602);
    c.font="500 38px 'Teko'";c.fillText('brochcustom@gmail.com',left,656);
    c.restore();
    await BrochQR.composite(card,{data:'https://brochcustom.com/',x:qrX,y:qrY,size:qrSize});
    c.font="500 32px 'Teko'";c.fillText('brochcustom.com',right,700);
    // Verify the QR after compositing onto the actual card, not only in isolation.
    const check=document.createElement('canvas');check.width=check.height=qrSize;
    check.getContext('2d').drawImage(card,qrX,qrY,qrSize,qrSize,0,0,qrSize,qrSize);
    if(BrochQR.decode(check)!=='https://brochcustom.com/')throw new Error('Card QR could not be verified');
    return card;
  }
  window.BrochBusinessCard=Object.freeze({render});
}());
