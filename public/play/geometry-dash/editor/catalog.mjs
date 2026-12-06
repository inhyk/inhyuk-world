const item=(id,name,frame,sheet='GJ_GameSheet-hd')=>({id,name,frame,sheet});
export const CATALOG=[
 {name:'블록',icon:'square_01_001.png',items:[1,2,3,4,6,7].map(id=>item(id,`블록 ${id}`,`square_${String(id).padStart(2,'0')}_001.png`))},
 {name:'가시',icon:'spike_01_001.png',items:[item(8,'가시','spike_01_001.png'),item(39,'작은 가시','spike_02_001.png')]},
 {name:'발판과 오브',icon:'ring_01_001.png',items:[item(35,'노란 점프 발판','bump_01_001.png'),item(36,'노란 점프 오브','ring_01_001.png'),item(67,'중력 발판','gravbump_01_001.png'),item(84,'중력 오브','gravring_01_001.png')]},
 {name:'포털',icon:'portal_03_front_001.png',items:[[12,'큐브',3],[13,'비행선',4],[47,'공',7],[111,'UFO',10],[660,'웨이브',13],[745,'로봇',14],[1331,'스파이더',17],[1933,'스윙',18]].map(([id,name,n])=>item(id,name+' 포털',`portal_${String(n).padStart(2,'0')}_front_001.png`,'GJ_GameSheet02-hd'))},
];
export const OBJECTS=new Map(CATALOG.flatMap(c=>c.items).map(o=>[o.id,o]));

export async function expandCatalog(){
 const extra=await(await fetch(new URL('catalog-extra.json',import.meta.url))).json();
 const decor={name:'장식',icon:'square_05_001.png',items:[]};CATALOG.push(decor);
 for(const item of extra){if(OBJECTS.has(item.id))continue;const target=['solid','slope'].includes(item.kind)?0:item.kind==='hazard'?1:['orb','pad','coin'].includes(item.kind)?2:['portal','speed'].includes(item.kind)?3:4;CATALOG[target].items.push(item);OBJECTS.set(item.id,item);}
}
