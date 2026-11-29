import type { Dictionary } from '@/language/dictionaries';
import './experience.css';

export function Experience({ t }: { t: Dictionary['experience'] }) {
  return (
    <section id="experience" className="sections px-12">
      <div className="wrapper">
        <div>
          <div className="section-title-row">
            <h2 className="section-title">
              {'< '}{t.title}
              <span className="blink-caret">|</span>
            </h2>

            <div className="section-background-line" />
          </div>
          <div className="relative pl-16">
            {t.items.map((element) => (
              <div
                key={element.id}
                className="experience-card"
              >
                <p className="experience-badge">{element.position}</p>
                <h3 className='text-xl mx-0 mt-4 mb-2'>{element.title}</h3>
                <p className='mb-3'>
                  {element.description.split('\n').map((str, index) => (
                    <span className='inline-block mb-2' key={index}>{str}</span>
                  ))}
                </p>
                <i>
                  {element.startDate} - {element.endDate}
                </i>
                <div className="card-ball" />
              </div>
            )).reverse()}
          </div>
        </div>
      </div>
    </section>
  );
}
