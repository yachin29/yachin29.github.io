const features = [
  {
    number: '01',
    title: '幅広いカリキュラム',
    description: '基礎から実践まで、目標に合わせて学べる。'
  },
  {
    number: '02',
    title: '東京の訓練校で一番長い歴史',
    description: '積み重ねてきた指導経験で、学びを支える。'
  },
  {
    number: '03',
    title: '就職率80%と高い就職率',
    description: '学んだ先のキャリアまで、しっかりサポート。'
  }
];

const courses = [
  {
    number: '01',
    title: 'Webフロントエンドコース',
    description: '見た目も動きも、自分の手でつくる。',
    tags: ['HTML', 'CSS', 'JavaScript', 'React']
  },
  {
    number: '02',
    title: 'バックエンド＆DBコース',
    description: 'サービスを支える仕組みをつくる。',
    tags: ['PHP', 'MySQL', 'API']
  },
  {
    number: '03',
    title: 'UI/UX＆Vibe Codingコース',
    description: 'デザインとAIで、アイデアをかたちに。',
    tags: ['Figma', 'Copilot', 'AI活用']
  }
];

const faqs = [
  {
    question: '未経験でも授業についていけますか？',
    answer: '基礎から段階的に学ぶカリキュラムのため、未経験からでも安心して習得できます。'
  },
  {
    question: '支払い方法や受講期間について教えてください。',
    answer: '期間や手続きの詳細につきましては、説明会・相談会にて詳しくご案内しております。'
  },
  {
    question: '就職サポートはどのような内容ですか？',
    answer: 'ポートフォリオ制作指導から面接対策まで、経験豊富な講師陣が個別にサポートします。'
  }
];

const featureList = document.querySelector('#feature-list');
const courseList = document.querySelector('#course-list');
const faqList = document.querySelector('#faq-list');

featureList.innerHTML = features.map((feature) => `
  <article class="feature-item">
    <span class="feature-number">${feature.number}</span>
    <h3>${feature.title}</h3>
    <p>${feature.description}</p>
  </article>
`).join('');

courseList.innerHTML = courses.map((course) => `
  <article class="course-row">
    <span class="course-index">${course.number} /</span>
    <div class="course-copy">
      <h3>${course.title}</h3>
      <p>${course.description}</p>
    </div>
    <div class="course-tags" aria-label="学習内容">
      ${course.tags.map((tag) => `<span>${tag}</span>`).join('')}
    </div>
    <span class="course-arrow" aria-hidden="true">↗</span>
  </article>
`).join('');

faqList.innerHTML = faqs.map((faq, index) => `
  <article class="faq-item">
    <h3 class="faq-heading-row">
      <button class="faq-question" type="button" aria-expanded="false" aria-controls="faq-answer-${index}">
        <span class="faq-question-text"><span class="faq-q">Q</span>${faq.question}</span>
        <span class="faq-toggle" aria-hidden="true">+</span>
      </button>
    </h3>
    <div class="faq-answer" id="faq-answer-${index}" aria-hidden="true">
      <div class="faq-answer-inner"><p><span class="faq-q">A</span>　${faq.answer}</p></div>
    </div>
  </article>
`).join('');

faqList.addEventListener('click', (event) => {
  const button = event.target.closest('.faq-question');
  if (!button) return;

  const item = button.closest('.faq-item');
  const answer = item.querySelector('.faq-answer');
  const isExpanded = button.getAttribute('aria-expanded') === 'true';

  faqList.querySelectorAll('.faq-question').forEach((question) => {
    question.setAttribute('aria-expanded', 'false');
    question.closest('.faq-item').classList.remove('is-open');
    question.closest('.faq-item').querySelector('.faq-answer').setAttribute('aria-hidden', 'true');
  });

  if (!isExpanded) {
    button.setAttribute('aria-expanded', 'true');
    item.classList.add('is-open');
    answer.setAttribute('aria-hidden', 'false');
  }
});