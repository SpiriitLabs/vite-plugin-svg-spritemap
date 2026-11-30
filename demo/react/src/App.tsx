import type { Icons } from './Icons'
import spritemap from 'virtual:spritemap'
import { Icon } from './Icon'

export function App() {
  return (
    <main>
      <h1>Vite Plugin SVG Spritemap Demo with React</h1>

      <p>This is a demo of the Vite Plugin SVG Spritemap feature.</p>

      <div className="example">
        <h2>Spritemap with &lt;use&gt;</h2>

        <div className="example__svgs">
          <svg className="icon">
            <use href="/__spritemap#icon-spiriit" />
          </svg>
          <svg className="icon">
            <use href="/__spritemap#icon-vite" />
          </svg>
        </div>
      </div>

      <div className="example">
        <h2>
          Icons from
          {' '}
          <code>virtual:spritemap</code>
        </h2>

        <p>
          The references above hardcode the route. This component does not: it reads the url the
          plugin serves, so it keeps working under a base, a custom route, or from a package that
          does not own the config.
        </p>

        <div className="example__svgs">
          {(spritemap.icons as Icons[]).map(name => (
            <Icon key={name} name={name} className="icon" />
          ))}
        </div>
      </div>

      <div className="example">
        <h2>Icon with a title</h2>

        <div className="example__svgs">
          <Icon name="vite" title="Vite" className="icon" />
        </div>
      </div>
    </main>
  )
}
