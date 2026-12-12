import db from '../db'
import { apiRoute } from './http'
import { tag, certification } from './validation'
import { httpError } from './errors'
const fields={tags:['name','color'],certifications:['name','issuer','issue_date','expiry_date','credential_url','badge_url','sort_order']}
export function catalogRoute(kind,creating=false) {
  return apiRoute(async(req,res)=>{
    const id=req.query.id
    if(req.method==='DELETE') {
      const result=await db.query(`DELETE FROM ${kind} WHERE id=$1 RETURNING id`,[id])
      if(!result.rows.length)throw httpError('Not found.',404)
      return res.status(204).end()
    }
    const data=req.body,keys=fields[kind],values=keys.map(k=>data[k])
    const sql=creating?`INSERT INTO ${kind}(${keys.join(',')}) VALUES(${keys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`:
      `UPDATE ${kind} SET ${keys.map((k,i)=>k+'=$'+(i+1)).join(',')} WHERE id=$${values.length+1} RETURNING *`
    if(!creating)values.push(id)
    const {rows}=await db.query(sql,values)
    if(!rows.length)throw httpError('Not found.',404)
    return res.status(creating?201:200).json(rows[0])
  },{methods:creating?['POST']:['PATCH','DELETE'],authenticated:true,query:creating?[]:['id'],body:kind==='tags'?tag:certification})
}
