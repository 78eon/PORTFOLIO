import db from '@/lib/db'
import { publicPage } from '@/lib/publicPage'
export const getServerSideProps=publicPage(async({params})=>{if(typeof params.slug!=='string'||params.slug.length>100)return {notFound:true};const row=(await db.query('SELECT slug FROM writeups WHERE slug=$1 AND published=true',[params.slug])).rows[0];return row?{redirect:{destination:'/writeups/'+row.slug,permanent:false}}:{notFound:true}})
export default function LabAlias(){return <main id="main-content"><h1>Laboratory temporarily unavailable</h1><p>Please try again later.</p></main>}
