// Preserve the historical educational entry URL without the retired graph.
export async function getServerSideProps(){return {redirect:{destination:'/ecosystem',permanent:false}}}
export default function LabRedirect(){return null}
