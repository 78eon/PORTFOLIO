// Preserve bookmarks made during the redesign while restoring the original
// homepage explorer. No data loading or backend API behavior changes here.
export async function getServerSideProps() {
  return { redirect: { destination: '/#cyber-explorer', permanent: false } }
}
export default function LabRedirect() { return null }
