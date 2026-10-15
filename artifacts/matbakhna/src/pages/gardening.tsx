import { ArrowRight, Sprout } from 'lucide-react';
import { Link } from 'wouter';

const assetUrl = (fileName: string) => `${import.meta.env.BASE_URL}${fileName}`;

const carrotSteps = [
  {
    title: 'جهّزي الجزء العلوي',
    description:
      'نقطع الجزء العلوي من الجزرة ونضعه في علبة صغيرة فيها قليل من الماء. اجعلي الماء يلامس قاعدة القطعة فقط.',
  },
  {
    title: 'اتركي مكان الأوراق جافاً',
    description:
      'لا تغمري مركز الجزء العلوي أو المنطقة التي تخرج منها الأوراق؛ حتى لا تتعفّن النبتة.',
  },
  {
    title: 'انقليها إلى التربة',
    description:
      'بعد أن تنمو النبتة وتظهر أول ورقة، ضعيها في التربة على عمق 1 سم.',
  },
];

const upcomingPlants = [
  {
    name: 'الكيوي',
    image: 'gardening-kiwi.jpg',
    alt: 'حبتا كيوي طازجتان، إحداهما مقطوعة وتظهر بذورها',
  },
  {
    name: 'الفراولة',
    image: 'gardening-strawberries.jpg',
    alt: 'مجموعة من حبات الفراولة الطازجة',
  },
];

export function GardeningPage() {
  return (
    <main className="mk-shell mk-garden-page">
      <Link href="/" className="mk-back" data-testid="link-garden-home">
        <ArrowRight size={16} />
        العودة إلى الوصفات
      </Link>

      <section className="mk-garden-hero" aria-labelledby="garden-title">
        <div>
          <p className="mk-garden-kicker"><Sprout /> زاوية الزراعة المنزلية</p>
          <h1 id="garden-title">نزرعها معاً</h1>
          <p>تجارب بسيطة للعناية بالنباتات والاستفادة من بقايا الخضار والفاكهة في البيت.</p>
        </div>
        <div className="mk-garden-hero-icon" aria-hidden="true">
          <Sprout />
        </div>
      </section>

      <section className="mk-garden-section" aria-labelledby="carrot-title">
        <div className="mk-section-head mk-garden-section-head">
          <div>
            <h2 id="carrot-title">الجزر</h2>
            <p>تجربة زراعة الجزء العلوي من الجزرة في المنزل.</p>
          </div>
          <span className="mk-garden-label"><Sprout size={15} /> التجربة الأولى</span>
        </div>

        <div className="mk-garden-carrot-card">
          <div className="mk-garden-image-wrap">
            <img
              className="mk-garden-carrot-image"
              src={assetUrl('gardening-carrot.jpg')}
              alt="الجزء العلوي من جزرة في علبة ماء لبدء نمو الأوراق"
              data-testid="img-gardening-carrot"
            />
            <span className="mk-garden-image-badge">من تجربتنا</span>
          </div>
          <ol className="mk-garden-steps">
            {carrotSteps.map((step, index) => (
              <li className="mk-garden-step" key={step.title}>
                <span className="mk-garden-step-number">{index + 1}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mk-garden-upcoming" aria-labelledby="garden-upcoming-title">
        <div className="mk-section-head mk-garden-section-head">
          <div>
            <h2 id="garden-upcoming-title">قريباً</h2>
            <p>أفكار وتجارب زراعة جديدة في الطريق.</p>
          </div>
        </div>
        <div className="mk-garden-upcoming-grid">
          {upcomingPlants.map((plant) => (
            <article className="mk-garden-upcoming-card" key={plant.name}>
              <div className="mk-garden-image-wrap">
                <img
                  className="mk-garden-upcoming-image"
                  src={assetUrl(plant.image)}
                  alt={plant.alt}
                  loading="lazy"
                  data-testid={`img-gardening-${plant.name}`}
                />
                <span className="mk-garden-image-badge">قريباً</span>
              </div>
              <div className="mk-garden-upcoming-body">
                <h3>{plant.name}</h3>
                <span className="mk-garden-coming">قريباً</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <aside className="mk-garden-note" role="note">
        <Sprout size={19} aria-hidden="true" />
        <div>
          <strong>لا زلنا نطوّر قسم الزراعة</strong>
          <p>نحضّر لكم تجارب وأفكاراً جديدة، وستجدونها هنا قريباً.</p>
        </div>
      </aside>
    </main>
  );
}
