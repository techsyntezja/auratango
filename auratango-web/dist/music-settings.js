export const defaultMusic={src:'/media/la-cumparsita.mp3',title:'La Cumparsita — Hugo Strasser Orchestra',volume:30,enabled:true,autoplay:true};
export function musicSettings(value={},storageUrl=''){
 const setting={...defaultMusic,...value};
 const prefix=storageUrl.replace(/\/$/,'')+'/storage/v1/object/public/site-media/';
 if(setting.src!==defaultMusic.src&&(!storageUrl||!setting.src?.startsWith(prefix)||!/^https:\/\//.test(setting.src)||!/^[-a-zA-Z0-9_]+\.mp3$/.test(setting.src.slice(prefix.length))))throw Error('Use the default track or an MP3 uploaded to the website.');
 if(!Number.isFinite(Number(setting.volume))||Number(setting.volume)<0||Number(setting.volume)>100)throw Error('Choose a volume between 0 and 100.');
 return {src:setting.src,title:String(setting.title||defaultMusic.title).trim().slice(0,160),volume:Number(setting.volume),enabled:setting.enabled!==false,autoplay:setting.autoplay!==false};
}
