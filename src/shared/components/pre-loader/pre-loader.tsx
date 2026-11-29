import './pre-loader.css'
import { PRELOADER_SCRIPT } from './pre-loader-script.mjs'

const SHARDS = [0, 1, 2, 3, 4, 5, 6, 7]
const PARTICLES = [0, 1, 2, 3, 4, 5]

export default function PreLoader(): React.JSX.Element {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PRELOADER_SCRIPT }} />
      <div className="pl" aria-hidden="true">
        <div className="pl-half pl-top" />
        <div className="pl-half pl-bot" />
        <div className="pl-flash" />
        <div className="pl-shards">
          {SHARDS.map((i) => <i key={i} className="pl-shard" />)}
        </div>
        <div className="pl-core">
          <div className="pl-track" />
          <div id="pl-bar" className="pl-bar" suppressHydrationWarning>
            <div className="pl-hot" />
          </div>
          <div id="pl-tip" className="pl-tip" suppressHydrationWarning>
            <i className="pl-dot" />
            {PARTICLES.map((i) => <i key={i} className="pl-pt" />)}
          </div>
        </div>
      </div>
    </>
  )
}
