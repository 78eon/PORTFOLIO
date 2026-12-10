import Link from 'next/link'
import Icon from '@/components/Icon'
export default function Hero() {
  return <section className="hero editorial-hero" aria-labelledby="hero-heading"><div className="shell hero-composition">
    <div><h1 id="hero-heading">Investigate.<br/>Test. Document.<br/><span>Defend.</span></h1>
      <p className="hero-description">An independent cybersecurity laboratory. Practical experiments, security assessments and field notes — documented with evidence and context.</p>
      <div className="hero-actions"><Link href="/labs" className="button button-primary">Explore the labs <Icon name="diagonal" size={16}/></Link><a href="#cyber-explorer" className="button button-quiet">Knowledge Lab <Icon name="down" size={16}/></a></div>
    </div>
    <aside className="hero-index" aria-label="Inside NEON"><h2>Work, made legible.</h2><p>A working record of the question, the method and what the evidence supports.</p>
      <Link href="/labs"><span>Security laboratories</span><span>Authorised exercises &amp; investigations</span><Icon name="diagonal" size={16}/></Link>
      <Link href="/reports"><span>Assessments &amp; reports</span><span>Explicit scope. Considered findings.</span><Icon name="diagonal" size={16}/></Link>
      <Link href="/notes"><span>Technical field notes</span><span>Concepts, commands &amp; references</span><Icon name="diagonal" size={16}/></Link>
    </aside>
  </div><div className="shell hero-colophon"><span>NEON — Security Labs, Assessments &amp; Field Notes</span><a href="#research">Read the field work <Icon name="down" size={14}/></a></div></section>
}
