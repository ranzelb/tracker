function localDate(date = new Date()){
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return [date.getFullYear(), month, day].join('-')
}
const tod=()=>localDate()
const addD=(d,n)=>{const dt=new Date(d+'T12:00:00');dt.setDate(dt.getDate()+n);return localDate(dt)}

function acctBalance(a){
  const txns=a.transactions||[]
  const inc=txns.filter(t=>t.type==='income').reduce((s,t)=>s+t.amt,0)
  const exp=txns.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amt,0)
  return (a.openingBalance||0)+inc-exp
}
