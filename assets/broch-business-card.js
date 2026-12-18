/* Original Broch wordmark, warm khaki lettering, and an edge-to-edge brown texture. */
(function () {
  'use strict';
  const load = src => new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = src; });
  async function render() {
    await document.fonts.ready;
    await Promise.all([document.fonts.load("500 34px 'Teko'"), document.fonts.load("42px 'Schadow'")]);
    const [texture, response, qr] = await Promise.all([
      load('/assets/qr/broch-qr-texture.png'), fetch('/assets/qr/broch-qr-wordmark.svg'),
      BrochQR.generate({data:'https://brochcustom.com/',size:2000,displaySize:400})
    ]);
    if (!response.ok) throw new Error('Wordmark unavailable');
    const mark = (await response.text()).replace(/#fff8f0/gi,'#D9C6A3');
    const wordmark = await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(mark));
    const card=document.createElement('canvas'); card.width=1400;card.height=800;
    const c=card.getContext('2d');
    c.beginPath();c.roundRect(0,0,1400,800,52);c.clip();
    c.fillStyle='#4C4037';c.fillRect(0,0,1400,800);
    const scale=Math.max(1400/texture.width,800/texture.height);
    c.drawImage(texture,(1400-texture.width*scale)/2,(800-texture.height*scale)/2,texture.width*scale,texture.height*scale);
    c.fillStyle='#D9C6A3';c.font="500 25px 'Teko',sans-serif";
    c.fillText('RIO GRANDE VALLEY',90,94);
    c.drawImage(wordmark,90,145,570,570*wordmark.height/wordmark.width);
    c.fillStyle='#E5D8BF';c.font="500 30px 'Teko',sans-serif";
    c.fillText('EMBROIDERY  ·  PRINTING  ·  ENGRAVING',90,455);
    c.strokeStyle='rgba(217,198,163,.35)';c.lineWidth=2;
    c.beginPath();c.moveTo(90,492);c.lineTo(700,492);c.stroke();
    c.font="42px 'Schadow',sans-serif";c.fillText('(956) 225-5859',90,567);
    c.font="36px 'Schadow',sans-serif";c.fillText('brochcustom@gmail.com',90,628);
    c.drawImage(qr.canvas,830,135,480,480);
    c.textAlign='center';c.font="500 29px 'Teko',sans-serif";c.fillText('brochcustom.com',1070,665);
    // Verify the QR after compositing onto the actual card, not only in isolation.
    const check=document.createElement('canvas');check.width=check.height=480;
    check.getContext('2d').drawImage(card,830,135,480,480,0,0,480,480);
    if(BrochQR.decode(check)!=='https://brochcustom.com/')throw new Error('Card QR could not be verified');
    return card;
  }
  window.BrochBusinessCard=Object.freeze({render});
}());
