import type { Dictionary } from '@/language/dictionaries';
import './experience.css';

export function Experience({ t }: { t: Dictionary['experience'] }) {
  return (
    <section id="section-experience" className="sections px-12">
      <div className="wrapper">
        <div>
          <div className="section-title-row">
            <h1 className="section-title">
              {'< '}{t.title}
              <span className="blink-caret">|</span>
            </h1>

            <div className="section-background-line" />
          </div>
          <div className="relative pl-16">
            {t.items.map((element) => (
              <div
                key={element.id}
                className="experience-card"
              >
                <h3>{element.position}</h3>
                <h2 className='text-xl mx-0 mt-4 mb-2'>{element.title}</h2>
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
