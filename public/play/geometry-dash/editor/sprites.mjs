const root=new URL('../dash/engine/assets/',import.meta.url);
export class Sprites{
 async load(){this.frames=await(await fetch(new URL('sprites.json',import.meta.url))).json();this.images={};await Promise.all(['GJ_GameSheet-hd','GJ_GameSheet02-hd','GJ_GameSheet03-hd'].map(async name=>{const img=new Image();img.src=new URL(name+'.png',root);await img.decode();this.images[name]=img;}));return this;}
 tile(name){const f=this.frames[name];if(!f)return null;if(f.canvas)return f.canvas;const nums=s=>(s?.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);const[x,y,w,h]=nums(f.textureRect),[sw,sh]=nums(f.spriteSourceSize),[ox,oy]=nums(f.spriteOffset);const c=document.createElement('canvas');c.width=sw||w;c.height=sh||h;const ctx=c.getContext('2d');ctx.translate(c.width/2+(ox||0),c.height/2-(oy||0));if(f.textureRotated){ctx.rotate(-Math.PI/2);ctx.drawImage(this.images[f.sheet],x,y,h,w,-h/2,-w/2,h,w);}else ctx.drawImage(this.images[f.sheet],x,y,w,h,-w/2,-h/2,w,h);f.canvas=c;return c;}
 icon(name){const c=this.tile(name);return c?c.toDataURL():'';}
 draw(ctx,name,x,y,scale=1){const c=this.tile(name);if(c)ctx.drawImage(c,x-c.width*scale/2,y-c.height*scale/2,c.width*scale,c.height*scale);}
}
