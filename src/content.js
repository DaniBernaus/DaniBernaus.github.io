// Todo el contenido de la web, en los tres idiomas.
// Para cambiar un texto, una experiencia o un proyecto, basta con tocar este archivo.
// JS puro: no usa el navegador (así `npm run check` lo puede revisar en Node).

export const LANGS = ['es', 'ca', 'en'];

export const PROFILE = {
  name: 'Daniel Bernaus Solé',
  shortName: 'Daniel Bernaus',
  email: 'danibernaussole@gmail.com',
  location: 'Barcelona',
  links: [
    { id: 'github', label: 'GitHub', url: 'https://github.com/DaniBernaus', handle: 'DaniBernaus' },
    { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/daniel-bernaus/', handle: 'daniel-bernaus' },
    { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/dani_bernaus/', handle: '@dani_bernaus' },
    { id: 'x', label: 'X', url: 'https://x.com/Dani_Bernaus', handle: '@Dani_Bernaus' },
  ],
};

// Textos sueltos de la página. La clave es la misma en los tres idiomas.
export const UI = {
  es: {
    'meta.title': 'Daniel Bernaus Solé · Desarrollador web',
    'meta.description': 'Portafolio de Daniel Bernaus Solé, desarrollador web y técnico informático de Barcelona: experiencia, formación y proyectos con Laravel, PHP y JavaScript.',
    'skip': 'Saltar al contenido',
    'nav.about': 'Sobre mí',
    'nav.experience': 'Experiencia',
    'nav.skills': 'Habilidades',
    'nav.projects': 'Proyectos',
    'nav.tools': 'Herramientas',
    'nav.contact': 'Contacto',
    'nav.menu': 'Abrir menú',
    'nav.lang': 'Idioma',
    'hero.hello': 'Hola, soy',
    'hero.role': 'Desarrollador web y técnico informático',
    'hero.text': 'Monto ordenadores, configuro redes y programo aplicaciones web. Me gusta entender cómo funciona todo, desde la placa base hasta el navegador.',
    'hero.status': 'Estudiando DAW en Barcelona',
    'hero.projects': 'Ver proyectos',
    'hero.contact': 'Contactar',
    'hero.scroll': 'Desliza',
    'about.title': 'Sobre mí',
    'about.p1': 'Soy de Barcelona y estudio el grado superior de Desarrollo de Aplicaciones Web en Mare de Déu de la Mercè, después de terminar el grado medio de Sistemas Microinformáticos y Redes en el mismo centro.',
    'about.p2': 'Empecé en la informática por el hardware y los sistemas operativos, y de ahí di el salto a programar. He trabajado como informático en una escuela, como desarrollador web en Centre Villar y como técnico informático en la Generalitat de Catalunya.',
    'about.p3': 'Me gusta trabajar en equipo y aprender haciendo. Fuera de clase sigo con proyectos propios: el más grande es PikSurvivor, un juego para el navegador con partidas online y servidor en la nube.',
    'about.stat.jobs': 'trabajos en informática',
    'about.stat.fp': 'ciclos de FP',
    'about.stat.langs': 'idiomas',
    'about.stat.game': 'juego publicado',
    'about.languages': 'Idiomas',
    'about.photo': 'Foto de Daniel Bernaus Solé',
    'exp.title': 'Experiencia',
    'exp.present': 'Actualidad',
    'exp.month': 'mes',
    'exp.months': 'meses',
    'edu.title': 'Formación',
    'edu.cfgs': 'Grado superior',
    'edu.cfgm': 'Grado medio',
    'skills.title': 'Habilidades',
    'skills.hint': 'Arrastra la esfera para girarla',
    'projects.title': 'Proyectos',
    'projects.featured': 'Proyecto destacado',
    'projects.live': 'Ver la web',
    'projects.play': 'Jugar ahora',
    'projects.code': 'Ver el código',
    'projects.demo': 'Probar la demo',
    'projects.download': 'Descargar para Windows',
    'projects.gallery': 'Capturas de la aplicación',
    'projects.open': 'Ampliar captura',
    'projects.prev': 'Anterior',
    'projects.next': 'Siguiente',
    'projects.close': 'Cerrar',
    'tools.title': 'Herramientas',
    'tools.lead': 'Herramientas gratis que he programado y que puedes usar ahora mismo, sin anuncios ni cuentas.',
    'tools.open': 'Abrir',
    'tools.all': 'Ver todas las herramientas',
    'contact.title': 'Contacto',
    'contact.lead': '¿Hablamos?',
    'contact.text': 'Si tienes una oferta de trabajo o de prácticas, un proyecto o simplemente una pregunta, escríbeme. Te responderé lo antes posible.',
    'contact.copy': 'Copiar',
    'contact.copied': '¡Copiado!',
    'contact.name': 'Tu nombre',
    'contact.message': 'Tu mensaje',
    'contact.send': 'Enviar mensaje',
    'contact.note': 'Se abrirá tu aplicación de correo con el mensaje listo para enviar.',
    'contact.subject': 'Contacto desde tu web: {name}',
    'contact.error': 'Escribe tu nombre y tu mensaje.',
    'contact.elsewhere': 'También estoy en',
    'footer.made': 'Diseñado y programado por Daniel Bernaus Solé.',
    'footer.top': 'Volver arriba',
    'footer.built': 'Hecho con Vite y Three.js',
  },
  ca: {
    'meta.title': 'Daniel Bernaus Solé · Desenvolupador web',
    'meta.description': 'Portafoli de Daniel Bernaus Solé, desenvolupador web i tècnic informàtic de Barcelona: experiència, formació i projectes amb Laravel, PHP i JavaScript.',
    'skip': 'Salta al contingut',
    'nav.about': 'Sobre mi',
    'nav.experience': 'Experiència',
    'nav.skills': 'Habilitats',
    'nav.projects': 'Projectes',
    'nav.tools': 'Eines',
    'nav.contact': 'Contacte',
    'nav.menu': 'Obre el menú',
    'nav.lang': 'Idioma',
    'hero.hello': 'Hola, soc',
    'hero.role': 'Desenvolupador web i tècnic informàtic',
    'hero.text': "Munto ordinadors, configuro xarxes i programo aplicacions web. M'agrada entendre com funciona tot, des de la placa base fins al navegador.",
    'hero.status': 'Estudiant DAW a Barcelona',
    'hero.projects': 'Veure projectes',
    'hero.contact': 'Contactar',
    'hero.scroll': 'Llisca',
    'about.title': 'Sobre mi',
    'about.p1': "Soc de Barcelona i estudio el grau superior de Desenvolupament d'Aplicacions Web a Mare de Déu de la Mercè, després d'acabar el grau mitjà de Sistemes Microinformàtics i Xarxes al mateix centre.",
    'about.p2': "Vaig començar en la informàtica pel maquinari i els sistemes operatius, i d'aquí vaig fer el salt a programar. He treballat com a informàtic en una escola, com a desenvolupador web a Centre Villar i com a tècnic informàtic a la Generalitat de Catalunya.",
    'about.p3': "M'agrada treballar en equip i aprendre fent. Fora de classe continuo amb projectes propis: el més gran és PikSurvivor, un joc per al navegador amb partides en línia i servidor al núvol.",
    'about.stat.jobs': "feines d'informàtica",
    'about.stat.fp': "cicles d'FP",
    'about.stat.langs': 'idiomes',
    'about.stat.game': 'joc publicat',
    'about.languages': 'Idiomes',
    'about.photo': 'Foto de Daniel Bernaus Solé',
    'exp.title': 'Experiència',
    'exp.present': 'Actualitat',
    'exp.month': 'mes',
    'exp.months': 'mesos',
    'edu.title': 'Formació',
    'edu.cfgs': 'Grau superior',
    'edu.cfgm': 'Grau mitjà',
    'skills.title': 'Habilitats',
    'skills.hint': "Arrossega l'esfera per girar-la",
    'projects.title': 'Projectes',
    'projects.featured': 'Projecte destacat',
    'projects.live': 'Veure la web',
    'projects.play': 'Juga ara',
    'projects.code': 'Veure el codi',
    'projects.demo': 'Provar la demo',
    'projects.download': 'Descarregar per a Windows',
    'projects.gallery': "Captures de l'aplicació",
    'projects.open': 'Amplia la captura',
    'projects.prev': 'Anterior',
    'projects.next': 'Següent',
    'projects.close': 'Tanca',
    'tools.title': 'Eines',
    'tools.lead': 'Eines gratuïtes que he programat i que pots fer servir ara mateix, sense anuncis ni comptes.',
    'tools.open': 'Obrir',
    'tools.all': 'Veure totes les eines',
    'contact.title': 'Contacte',
    'contact.lead': 'Parlem?',
    'contact.text': 'Si tens una oferta de feina o de pràctiques, un projecte o simplement una pregunta, escriu-me. Et respondré tan aviat com pugui.',
    'contact.copy': 'Copia',
    'contact.copied': 'Copiat!',
    'contact.name': 'El teu nom',
    'contact.message': 'El teu missatge',
    'contact.send': 'Envia el missatge',
    'contact.note': "S'obrirà la teva aplicació de correu amb el missatge a punt per enviar.",
    'contact.subject': 'Contacte des de la teva web: {name}',
    'contact.error': 'Escriu el teu nom i el teu missatge.',
    'contact.elsewhere': 'També em trobaràs a',
    'footer.made': 'Dissenyat i programat per Daniel Bernaus Solé.',
    'footer.top': 'Torna a dalt',
    'footer.built': 'Fet amb Vite i Three.js',
  },
  en: {
    'meta.title': 'Daniel Bernaus Solé · Web developer',
    'meta.description': 'Portfolio of Daniel Bernaus Solé, web developer and IT technician from Barcelona: experience, education and projects built with Laravel, PHP and JavaScript.',
    'skip': 'Skip to content',
    'nav.about': 'About',
    'nav.experience': 'Experience',
    'nav.skills': 'Skills',
    'nav.projects': 'Projects',
    'nav.tools': 'Tools',
    'nav.contact': 'Contact',
    'nav.menu': 'Open menu',
    'nav.lang': 'Language',
    'hero.hello': "Hi, I'm",
    'hero.role': 'Web developer & IT technician',
    'hero.text': 'I build computers, set up networks and code web applications. I like understanding how everything works, from the motherboard to the browser.',
    'hero.status': 'Studying web development in Barcelona',
    'hero.projects': 'See projects',
    'hero.contact': 'Get in touch',
    'hero.scroll': 'Scroll',
    'about.title': 'About me',
    'about.p1': "I'm from Barcelona and I'm studying Web Application Development, a higher vocational degree, at Mare de Déu de la Mercè, after completing Microcomputer Systems and Networks at the same school.",
    'about.p2': "I got into IT through hardware and operating systems, and from there I moved into programming. I've worked as an IT assistant at a school, as a web developer at Centre Villar and as an IT technician for the Generalitat de Catalunya, the Catalan Government.",
    'about.p3': 'I enjoy teamwork and learning by doing. Outside class I keep building my own projects: the biggest one is PikSurvivor, a browser game with online matches and a cloud backend.',
    'about.stat.jobs': 'IT jobs',
    'about.stat.fp': 'vocational degrees',
    'about.stat.langs': 'languages',
    'about.stat.game': 'published game',
    'about.languages': 'Languages',
    'about.photo': 'Photo of Daniel Bernaus Solé',
    'exp.title': 'Experience',
    'exp.present': 'Present',
    'exp.month': 'month',
    'exp.months': 'months',
    'edu.title': 'Education',
    'edu.cfgs': 'Higher vocational degree',
    'edu.cfgm': 'Intermediate vocational degree',
    'skills.title': 'Skills',
    'skills.hint': 'Drag the sphere to spin it',
    'projects.title': 'Projects',
    'projects.featured': 'Featured project',
    'projects.live': 'Visit website',
    'projects.play': 'Play now',
    'projects.code': 'View code',
    'projects.demo': 'Try the demo',
    'projects.download': 'Download for Windows',
    'projects.gallery': 'App screenshots',
    'projects.open': 'Enlarge screenshot',
    'projects.prev': 'Previous',
    'projects.next': 'Next',
    'projects.close': 'Close',
    'tools.title': 'Tools',
    'tools.lead': 'Free tools I have built that you can use right now, with no ads and no accounts.',
    'tools.open': 'Open',
    'tools.all': 'See all tools',
    'contact.title': 'Contact',
    'contact.lead': "Let's talk",
    'contact.text': "If you have a job or internship offer, a project or just a question, drop me a line. I'll get back to you as soon as I can.",
    'contact.copy': 'Copy',
    'contact.copied': 'Copied!',
    'contact.name': 'Your name',
    'contact.message': 'Your message',
    'contact.send': 'Send message',
    'contact.note': 'Your email app will open with the message ready to send.',
    'contact.subject': 'Contact from your website: {name}',
    'contact.error': 'Please write your name and your message.',
    'contact.elsewhere': 'You can also find me on',
    'footer.made': 'Designed and built by Daniel Bernaus Solé.',
    'footer.top': 'Back to top',
    'footer.built': 'Made with Vite and Three.js',
  },
};

// Nombres de los meses para las fechas de la experiencia.
export const MONTHS = {
  es: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  ca: ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

// Experiencia laboral, de la más nueva a la más antigua (según el CV).
// Fechas 'AAAA-MM'; `end: null` = sigue ahora.
export const EXPERIENCE = [
  {
    company: 'Generalitat de Catalunya',
    url: 'https://web.gencat.cat',
    role: { es: 'Técnico informático', ca: 'Tècnic informàtic', en: 'IT technician' },
    start: '2026-07',
    end: '2026-09',
    points: {
      es: ['Mantenimiento informático.', 'Asistencia técnica.', 'Sistemas operativos.', 'Maquetación.'],
      ca: ['Manteniment informàtic.', 'Assistència tècnica.', 'Sistemes operatius.', 'Maquetació.'],
      en: ['IT maintenance.', 'Technical support.', 'Operating systems.', 'Layout work.'],
    },
    tags: [
      { es: 'Soporte', ca: 'Suport', en: 'Support' },
      { es: 'Sistemas operativos', ca: 'Sistemes operatius', en: 'Operating systems' },
    ],
  },
  {
    company: 'Centre Villar',
    url: 'https://centrevillar.com',
    role: { es: 'Desarrollador web', ca: 'Desenvolupador web', en: 'Web developer' },
    start: '2025-11',
    end: '2026-07',
    points: {
      es: [
        'Desarrollo con PHP y Laravel, y con JavaScript, HTML y CSS.',
        'Creación, gestión y mantenimiento de bases de datos con HeidiSQL.',
        'Control de versiones con Git y GitHub.',
        'Mantenimiento informático y montaje de equipos.',
        'Aplicación de reservas de material y espacios para el profesorado (está en Proyectos).',
      ],
      ca: [
        'Desenvolupament amb PHP i Laravel, i amb JavaScript, HTML i CSS.',
        'Creació, gestió i manteniment de bases de dades amb HeidiSQL.',
        'Control de versions amb Git i GitHub.',
        "Manteniment informàtic i muntatge d'equips.",
        "Aplicació de reserves de material i espais per al professorat (és a Projectes).",
      ],
      en: [
        'Development with PHP and Laravel, plus JavaScript, HTML and CSS.',
        'Creating, managing and maintaining databases with HeidiSQL.',
        'Version control with Git and GitHub.',
        'IT maintenance and computer assembly.',
        'Equipment and room booking app for the teaching staff (see Projects).',
      ],
    },
    tags: ['PHP', 'Laravel', 'JavaScript', 'MySQL', 'HeidiSQL', 'GitHub'],
  },
  {
    company: 'Escola la Muntanyeta',
    url: 'https://lamuntanyeta.cat',
    role: { es: 'Informático', ca: 'Informàtic', en: 'IT assistant' },
    start: '2022-11',
    end: '2023-07',
    points: {
      es: [
        'Gestión y configuración de equipos informáticos.',
        'Instalación y configuración de sistemas operativos.',
        'Mantenimiento informático.',
        'Gestión de redes.',
      ],
      ca: [
        "Gestió i configuració d'equips informàtics.",
        'Instal·lació i configuració de sistemes operatius.',
        'Manteniment informàtic.',
        'Gestió de xarxes.',
      ],
      en: [
        'Managing and configuring computers.',
        'Installing and configuring operating systems.',
        'IT maintenance.',
        'Network management.',
      ],
    },
    tags: [
      'Hardware',
      { es: 'Redes', ca: 'Xarxes', en: 'Networking' },
      { es: 'Sistemas operativos', ca: 'Sistemes operatius', en: 'Operating systems' },
    ],
  },
];

// Formación (según el CV). `end: null` = la estoy cursando.
export const EDUCATION = [
  {
    level: 'cfgs',
    title: { es: 'Desarrollo de Aplicaciones Web', ca: "Desenvolupament d'Aplicacions Web", en: 'Web Application Development' },
    school: 'Mare de Déu de la Mercè',
    start: 2024,
    end: null,
    text: {
      es: 'Programación en Java y JavaScript, lenguajes de marcas (HTML, CSS, XML), bases de datos SQL y entornos de desarrollo como NetBeans y VS Code.',
      ca: 'Programació en Java i JavaScript, llenguatges de marques (HTML, CSS, XML), bases de dades SQL i entorns de desenvolupament com NetBeans i VS Code.',
      en: 'Programming in Java and JavaScript, markup languages (HTML, CSS, XML), SQL databases and development environments such as NetBeans and VS Code.',
    },
  },
  {
    level: 'cfgm',
    title: { es: 'Sistemas Microinformáticos y Redes', ca: 'Sistemes Microinformàtics i Xarxes', en: 'Microcomputer Systems and Networks' },
    school: 'Mare de Déu de la Mercè',
    start: 2021,
    end: 2023,
    text: {
      es: 'Instalación, mantenimiento y gestión de sistemas informáticos, y configuración y resolución de problemas en redes y servicios de comunicaciones.',
      ca: 'Instal·lació, manteniment i gestió de sistemes informàtics, i configuració i resolució de problemes en xarxes i serveis de comunicacions.',
      en: 'Installing, maintaining and managing computer systems, and configuring and troubleshooting networks and communication services.',
    },
  },
];

// Idiomas que hablo (según el CV).
export const SPOKEN = [
  { name: { es: 'Catalán', ca: 'Català', en: 'Catalan' }, level: { es: 'Nativo', ca: 'Natiu', en: 'Native' }, value: 1 },
  { name: { es: 'Castellano', ca: 'Castellà', en: 'Spanish' }, level: { es: 'Nativo', ca: 'Natiu', en: 'Native' }, value: 1 },
  { name: { es: 'Inglés', ca: 'Anglès', en: 'English' }, level: { es: 'Nivel medio', ca: 'Nivell mitjà', en: 'Intermediate' }, value: 0.55 },
];

// Habilidades por grupos (según el CV y el trabajo en Centre Villar).
export const SKILL_GROUPS = [
  {
    id: 'dev',
    title: { es: 'Desarrollo web', ca: 'Desenvolupament web', en: 'Web development' },
    items: ['HTML5', 'CSS', 'JavaScript', 'PHP', 'Laravel', 'Java', 'SQL'],
  },
  {
    id: 'sys',
    title: { es: 'Sistemas y soporte', ca: 'Sistemes i suport', en: 'Systems & support' },
    items: [
      { es: 'Hardware y montaje', ca: 'Maquinari i muntatge', en: 'Hardware & PC building' },
      { es: 'Redes', ca: 'Xarxes', en: 'Networking' },
      { es: 'Sistemas operativos', ca: 'Sistemes operatius', en: 'Operating systems' },
      { es: 'Ciberseguridad', ca: 'Ciberseguretat', en: 'Cybersecurity' },
      { es: 'Asistencia técnica', ca: 'Assistència tècnica', en: 'Technical support' },
      { es: 'Ofimática', ca: 'Ofimàtica', en: 'Office software' },
    ],
  },
  {
    id: 'tools',
    title: { es: 'Herramientas', ca: 'Eines', en: 'Tools' },
    items: ['Git', 'GitHub', 'HeidiSQL', 'MySQL', 'VS Code', 'NetBeans'],
  },
];

// Palabras de la esfera 3D (además de las de los grupos).
export const SPHERE_EXTRA = [
  'Blade',
  { es: 'Trabajo en equipo', ca: 'Treball en equip', en: 'Teamwork' },
  { es: 'Montaje de equipos', ca: "Muntatge d'equips", en: 'PC assembly' },
];

// Proyectos. `art: 'pixel'` = dibujo propio de la tarjeta; si no, `images`.
export const PROJECTS = [
  {
    id: 'piksurvivor',
    name: 'PikSurvivor',
    featured: true,
    badge: 'Beta',
    year: '2026',
    type: { es: 'Juego para navegador', ca: 'Joc per al navegador', en: 'Browser game' },
    art: 'pixel',
    summary: {
      es: 'Juego de supervivencia para el navegador en el que diriges un ejército que crece en cada partida. Es un proyecto de fan sin ánimo de lucro, gratis y publicado en piksurvivor.com.',
      ca: "Joc de supervivència per al navegador en què dirigeixes un exèrcit que creix a cada partida. És un projecte de fan sense ànim de lucre, gratuït i publicat a piksurvivor.com.",
      en: 'A survival game for the browser where you lead an army that grows every run. It is a free, non-profit fan project, published at piksurvivor.com.',
    },
    groups: [
      {
        title: { es: 'Qué tiene', ca: 'Què té', en: "What's inside" },
        items: {
          es: [
            'Cooperativo y versus online de navegador a navegador (WebRTC), con salas por código, invitaciones a amigos y cambio de anfitrión si alguien se va.',
            'Cuentas, rankings semanales e históricos, tienda, gacha y logros.',
            '9 idiomas, controles táctiles para móvil y se puede instalar como app.',
          ],
          ca: [
            "Cooperatiu i versus en línia de navegador a navegador (WebRTC), amb sales per codi, invitacions a amics i canvi d'amfitrió si algú marxa.",
            'Comptes, rànquings setmanals i històrics, botiga, gacha i assoliments.',
            "9 idiomes, controls tàctils per al mòbil i es pot instal·lar com una app.",
          ],
          en: [
            'Online co-op and versus straight between browsers (WebRTC), with room codes, friend invites and host migration if someone leaves.',
            'Accounts, weekly and all-time rankings, shop, gacha and achievements.',
            '9 languages, touch controls for phones and it can be installed as an app.',
          ],
        },
      },
      {
        title: { es: 'Por dentro', ca: 'Per dins', en: 'Under the hood' },
        items: {
          es: [
            'Simulación determinista a 60 pasos por segundo, separada del dibujado, con una cuadrícula espacial para mover cientos de enemigos.',
            'Anti-trampas: el servidor (Cloud Functions) vuelve a jugar cada partida con el mismo código antes de dar los premios.',
            'Publicación automática con GitHub Actions: si fallan las pruebas, no se publica.',
          ],
          ca: [
            'Simulació determinista a 60 passos per segon, separada del dibuix, amb una quadrícula espacial per moure centenars d\'enemics.',
            'Antitrampes: el servidor (Cloud Functions) torna a jugar cada partida amb el mateix codi abans de donar els premis.',
            'Publicació automàtica amb GitHub Actions: si fallen les proves, no es publica.',
          ],
          en: [
            'Deterministic simulation at 60 steps per second, kept apart from rendering, with a spatial grid to move hundreds of enemies.',
            'Anti-cheat: the server (Cloud Functions) replays every run with the same code before handing out rewards.',
            'Automatic deploys with GitHub Actions: if the tests fail, nothing ships.',
          ],
        },
      },
    ],
    tags: ['JavaScript', 'Phaser', 'Vite', 'Node.js', 'Firebase', 'Cloud Functions', 'Firestore', 'WebRTC', 'GitHub Actions'],
    links: [{ kind: 'play', url: 'https://piksurvivor.com' }],
  },
  {
    id: 'villar',
    name: 'Reservas Centre Villar',
    year: '2025 – 2026',
    type: { es: 'Aplicación web · En equipo', ca: 'Aplicació web · En equip', en: 'Web app · Team project' },
    summary: {
      es: 'Aplicación para Centre Villar con la que el profesorado reserva el material audiovisual y los espacios del centro (platós, sala de edición, auditorio) y administración lo controla todo. La desarrollé en equipo con un compañero mientras trabajaba como desarrollador web en el centro.',
      ca: "Aplicació per a Centre Villar amb què el professorat reserva el material audiovisual i els espais del centre (platós, sala d'edició, auditori) i l'administració ho controla tot. La vaig desenvolupar en equip amb un company mentre treballava com a desenvolupador web al centre.",
      en: "An app for Centre Villar where teachers book the school's audiovisual equipment and rooms (studios, editing suite, auditorium) and the admin team keeps everything under control. I built it together with a classmate while working there as a web developer.",
    },
    groups: [
      {
        title: { es: 'Profesorado', ca: 'Professorat', en: 'Teachers' },
        items: {
          es: [
            'Reservar por fecha y franja horaria o directamente por material, eligiendo cantidades.',
            'Ver, modificar, anular y repetir sus reservas, y consultar las del resto.',
            'Confirmar la devolución del material y avisar de incidencias.',
            'Reportar averías y editar su perfil y su correo de avisos.',
          ],
          ca: [
            'Reservar per data i franja horària o directament per material, triant quantitats.',
            'Veure, modificar, anul·lar i repetir les seves reserves, i consultar les de la resta.',
            'Confirmar el retorn del material i avisar d\'incidències.',
            'Informar d\'avaries i editar el seu perfil i el correu d\'avisos.',
          ],
          en: [
            'Book by date and time slot, or straight by item, choosing quantities.',
            'View, edit, cancel and repeat their bookings, and check everyone else\'s.',
            'Confirm that equipment has been returned and flag any issues.',
            'Report broken equipment and edit their profile and notification email.',
          ],
        },
      },
      {
        title: { es: 'Administración', ca: 'Administració', en: 'Admin panel' },
        items: {
          es: [
            'Gestionar usuarios, material, espacios y reservas: crear, buscar, editar, pausar, reactivar y eliminar.',
            'Seguir cada avería por estados hasta que se arregla.',
            'Estadísticas de uso e incidencias del material, con exportación a CSV.',
          ],
          ca: [
            'Gestionar usuaris, material, espais i reserves: crear, cercar, editar, pausar, reactivar i eliminar.',
            'Seguir cada avaria per estats fins que s\'arregla.',
            'Estadístiques d\'ús i incidències del material, amb exportació a CSV.',
          ],
          en: [
            'Manage users, equipment, rooms and bookings: create, search, edit, pause, reactivate and delete.',
            'Track every breakdown through its states until it is fixed.',
            'Usage and incident statistics for the equipment, with CSV export.',
          ],
        },
      },
      {
        title: { es: 'Por dentro', ca: 'Per dins', en: 'Under the hood' },
        items: {
          es: [
            'Inicio de sesión con roles (profesorado y administración) y rutas protegidas con middleware.',
            'Correos automáticos al crear, modificar, anular, repetir o devolver una reserva, al cambiar el estado de una avería y para recuperar la contraseña.',
            'Base de datos MySQL con migraciones de Laravel, gestionada con HeidiSQL.',
          ],
          ca: [
            'Inici de sessió amb rols (professorat i administració) i rutes protegides amb middleware.',
            "Correus automàtics en crear, modificar, anul·lar, repetir o retornar una reserva, en canviar l'estat d'una avaria i per recuperar la contrasenya.",
            'Base de dades MySQL amb migracions de Laravel, gestionada amb HeidiSQL.',
          ],
          en: [
            'Role-based login (teachers and admins) with routes protected by middleware.',
            'Automatic emails when a booking is created, edited, cancelled, repeated or returned, when a breakdown changes state and for password resets.',
            'MySQL database with Laravel migrations, managed with HeidiSQL.',
          ],
        },
      },
    ],
    images: [
      { src: 'img/projects/villar-estadisticas.webp', caption: { es: 'Estadísticas de material', ca: 'Estadístiques de material', en: 'Equipment statistics' } },
      { src: 'img/projects/villar-reservar.webp', caption: { es: 'Hacer una reserva', ca: 'Fer una reserva', en: 'Making a booking' } },
      { src: 'img/projects/villar-mis-reservas.webp', caption: { es: 'Mis reservas', ca: 'Les meves reserves', en: 'My bookings' } },
      { src: 'img/projects/villar-usuarios.webp', caption: { es: 'Gestión de usuarios', ca: "Gestió d'usuaris", en: 'User management' } },
    ],
    tags: ['Laravel 11', 'PHP 8.2', 'MySQL', 'Blade', 'JavaScript', 'CSS', 'HeidiSQL', 'Git'],
    links: [
      { kind: 'demo', url: 'demos/villar/index.html' },
      { kind: 'code', url: 'https://github.com/mlopezdaw2n25/VillarPracticas' },
    ],
  },
  {
    id: 'gestiofct',
    name: 'Gestió FCT',
    year: '2026',
    type: { es: 'Aplicación web · Proyecto individual', ca: 'Aplicació web · Projecte individual', en: 'Web app · Solo project' },
    summary: {
      es: 'Aplicación web para que un centro de FP gestione las prácticas en empresa (FCT) de su alumnado: alumnos, ciclos, acuerdos con las empresas y los días trabajados cada mes. La hice yo solo como proyecto del grado superior de DAW.',
      ca: "Aplicació web perquè un centre de FP gestioni les pràctiques a empresa (FCT) del seu alumnat: alumnes, cicles, acords amb les empreses i els dies treballats cada mes. La vaig fer jo sol com a projecte del grau superior de DAW.",
      en: "A web app for a vocational school to manage its students' work placements (FCT): students, courses, agreements with companies and days worked each month. I built it on my own as a project for my DAW (web development) course.",
    },
    groups: [
      {
        title: { es: 'Qué gestiona', ca: 'Què gestiona', en: 'What it manages' },
        items: {
          es: [
            'Alumnos con su DNI, número de la Seguridad Social y necesidades de apoyo, con buscador por nombre, apellidos o DNI.',
            'Ciclos formativos con su curso, grupo, turno y horas de estancia.',
            'Acuerdos FCT de cada alumno: fechas, curso académico y quién califica (empresa o centro), con buscador y filtros.',
            'Sesiones de cada acuerdo, mes a mes, con los días trabajados y el total frente a las horas de estancia.',
          ],
          ca: [
            'Alumnes amb el DNI, el número de la Seguretat Social i les necessitats de suport, amb cercador per nom, cognoms o DNI.',
            "Cicles formatius amb el curs, el grup, el torn i les hores d'estada.",
            'Acords FCT de cada alumne: dates, curs acadèmic i qui qualifica (empresa o centre), amb cercador i filtres.',
            "Sessions de cada acord, mes a mes, amb els dies treballats i el total davant les hores d'estada.",
          ],
          en: [
            'Students with their ID, social security number and support needs, searchable by name, surname or ID.',
            'Vocational courses with their year, group, shift and placement hours.',
            "Each student's placement agreements: dates, school year and who grades them (company or school), with search and filters.",
            'Monthly sessions for each agreement, with the days worked and the total against the placement hours.',
          ],
        },
      },
      {
        title: { es: 'Usuarios y roles', ca: 'Usuaris i rols', en: 'Users and roles' },
        items: {
          es: [
            'Tres roles: administración, auxiliares y tutores de prácticas, cada uno con sus permisos.',
            'Panel de inicio con indicadores, accesos rápidos y los últimos alumnos y acuerdos.',
            'Alta, edición y baja de usuarios (solo administración).',
          ],
          ca: [
            'Tres rols: administració, auxiliars i tutors de pràctiques, cadascun amb els seus permisos.',
            "Tauler d'inici amb indicadors, accessos ràpids i els últims alumnes i acords.",
            "Alta, edició i baixa d'usuaris (només administració).",
          ],
          en: [
            'Three roles: admins, assistants and placement tutors, each with its own permissions.',
            'Home dashboard with key figures, quick actions and the latest students and agreements.',
            'Create, edit and remove users (admins only).',
          ],
        },
      },
      {
        title: { es: 'Por dentro', ca: 'Per dins', en: 'Under the hood' },
        items: {
          es: [
            'Laravel 11 con Eloquent, relaciones entre tablas y migraciones con claves foráneas.',
            'Rutas protegidas con un middleware propio por rol y una política (policy) para cada modelo.',
            'Seeders y factories con datos de ejemplo para probarla desde cero.',
            'Interfaz en catalán hecha con Blade y Tailwind CSS.',
          ],
          ca: [
            'Laravel 11 amb Eloquent, relacions entre taules i migracions amb claus foranes.',
            'Rutes protegides amb un middleware propi per rol i una política (policy) per a cada model.',
            "Seeders i factories amb dades d'exemple per provar-la des de zero.",
            'Interfície en català feta amb Blade i Tailwind CSS.',
          ],
          en: [
            'Laravel 11 with Eloquent, table relationships and migrations with foreign keys.',
            'Routes protected by a custom role middleware and a policy for each model.',
            'Seeders and factories with sample data to try it from scratch.',
            'Catalan interface built with Blade and Tailwind CSS.',
          ],
        },
      },
    ],
    images: [
      { src: 'img/projects/fct-dashboard.webp', caption: { es: 'Panel de inicio', ca: "Tauler d'inici", en: 'Dashboard' } },
      { src: 'img/projects/fct-acords.webp', caption: { es: 'Acuerdos FCT', ca: 'Acords FCT', en: 'Placement agreements' } },
      { src: 'img/projects/fct-acord.webp', caption: { es: 'Detalle de un acuerdo', ca: "Detall d'un acord", en: 'Agreement details' } },
      { src: 'img/projects/fct-usuaris.webp', caption: { es: 'Usuarios y roles', ca: 'Usuaris i rols', en: 'Users and roles' } },
    ],
    tags: ['Laravel 11', 'PHP 8.2', 'MySQL', 'Blade', 'Tailwind CSS', 'Eloquent', 'Git'],
    links: [{ kind: 'code', url: 'https://github.com/DaniBernaus/gestioPractiques' }],
  },
  {
    id: 'bajalo',
    name: 'Bájalo',
    year: '2026',
    type: { es: 'Aplicación para Windows · Proyecto individual', ca: 'Aplicació per a Windows · Projecte individual', en: 'Windows app · Solo project' },
    summary: {
      es: 'Pegas el enlace de un vídeo de YouTube, Instagram Reels, TikTok o X y lo descargas en MP4 con la calidad original o solo el audio en MP3. Es un solo archivo, «Descargar videos.exe», que se abre sin instalar nada y funciona en tu propio ordenador, sin anuncios ni cuentas.',
      ca: "Enganxes l'enllaç d'un vídeo de YouTube, Instagram Reels, TikTok o X i el descarregues en MP4 amb la qualitat original o només l'àudio en MP3. És un sol arxiu, «Descargar videos.exe», que s'obre sense instal·lar res i funciona al teu ordinador, sense anuncis ni comptes.",
      en: 'Paste a link from YouTube, Instagram Reels, TikTok or X and download the video as an MP4 in its original quality, or just the audio as an MP3. It is a single file, “Descargar videos.exe”, that opens without installing anything and runs on your own computer, with no ads and no accounts.',
    },
    groups: [
      {
        title: { es: 'Qué hace', ca: 'Què fa', en: 'What it does' },
        items: {
          es: [
            'MP4 a la calidad original (une el mejor vídeo y el mejor audio con FFmpeg) o MP3 a máxima calidad con título, autor y carátula.',
            'Progreso en directo, cola de descargas, cancelar y reintentar.',
            'Errores explicados (vídeo privado, borrado o que pide iniciar sesión) y un botón para actualizar yt-dlp cuando una web cambia.',
          ],
          ca: [
            "MP4 amb la qualitat original (uneix el millor vídeo i el millor àudio amb FFmpeg) o MP3 a màxima qualitat amb títol, autor i caràtula.",
            'Progrés en directe, cua de descàrregues, cancel·lar i tornar-ho a provar.',
            "Errors explicats (vídeo privat, esborrat o que demana iniciar sessió) i un botó per actualitzar yt-dlp quan una web canvia.",
          ],
          en: [
            'MP4 in the original quality (merges the best video and best audio with FFmpeg) or top-quality MP3 with title, artist and cover art.',
            'Live progress, a download queue, cancel and retry.',
            'Plain-language errors (private, deleted or login-only videos) and a button to update yt-dlp when a site changes.',
          ],
        },
      },
      {
        title: { es: 'Para usarlo', ca: 'Per fer-lo servir', en: 'How to use it' },
        items: {
          es: [
            'Descarga «Descargar videos.exe» (Windows 10 y 11, 64 bits) y ábrelo con doble clic: abre la página en el navegador.',
            'La primera vez descarga sus herramientas (unos 160 MB, solo esa vez). Al cerrar su ventana se cierra todo.',
            'No está firmado con un certificado de pago, así que Windows puede avisar: «Más información» y «Ejecutar de todas formas».',
          ],
          ca: [
            "Descarrega «Descargar videos.exe» (Windows 10 i 11, 64 bits) i obre'l amb doble clic: obre la pàgina al navegador.",
            'La primera vegada descarrega les seves eines (uns 160 MB, només aquella vegada). En tancar la seva finestra es tanca tot.',
            'No està signat amb un certificat de pagament, així que Windows pot avisar: «Més informació» i «Executa igualment».',
          ],
          en: [
            'Download “Descargar videos.exe” (Windows 10 and 11, 64-bit) and double-click it: the page opens in your browser.',
            'The first time it downloads its tools (about 160 MB, only once). Closing its window shuts everything down.',
            'It is not signed with a paid certificate, so Windows may warn you: click “More info” and then “Run anyway”.',
          ],
        },
      },
      {
        title: { es: 'Por dentro', ca: 'Per dins', en: 'Under the hood' },
        items: {
          es: [
            'Servidor en Node.js sin dependencias que lanza yt-dlp, lee su progreso línea a línea y lo envía a la página con Server-Sent Events.',
            'El .exe es una Single Executable Application de Node.js (código juntado con esbuild e icono con rcedit) que monta y publica GitHub Actions.',
            'Instalador que baja yt-dlp, FFmpeg y Deno de sus publicaciones oficiales y comprueba su huella SHA-256 antes de usarlos.',
            'Seguridad: solo atiende a tu ordenador (127.0.0.1), comprueba Host y Origin, solo acepta enlaces de esas cuatro webs y nunca pasa por la shell.',
          ],
          ca: [
            "Servidor en Node.js sense dependències que llança yt-dlp, llegeix el seu progrés línia a línia i l'envia a la pàgina amb Server-Sent Events.",
            "L'.exe és una Single Executable Application de Node.js (codi ajuntat amb esbuild i icona amb rcedit) que munta i publica GitHub Actions.",
            "Instal·lador que baixa yt-dlp, FFmpeg i Deno de les seves publicacions oficials i en comprova l'empremta SHA-256 abans de fer-los servir.",
            "Seguretat: només atén el teu ordinador (127.0.0.1), comprova Host i Origin, només accepta enllaços d'aquestes quatre webs i mai passa per la shell.",
          ],
          en: [
            'Dependency-free Node.js server that runs yt-dlp, parses its progress line by line and streams it to the page with Server-Sent Events.',
            'The .exe is a Node.js Single Executable Application (bundled with esbuild, icon set with rcedit), built and published by GitHub Actions.',
            'An installer that fetches yt-dlp, FFmpeg and Deno from their official releases and checks their SHA-256 checksums before using them.',
            'Security: it only serves your own computer (127.0.0.1), checks Host and Origin, accepts links from those four sites only and never goes through a shell.',
          ],
        },
      },
    ],
    images: [
      { src: 'img/projects/bajalo-inicio.webp', caption: { es: 'Pantalla principal', ca: 'Pantalla principal', en: 'Main screen' } },
      { src: 'img/projects/bajalo-descargando.webp', caption: { es: 'Descargando «Spring» (Blender Studio, CC BY)', ca: 'Descarregant «Spring» (Blender Studio, CC BY)', en: 'Downloading “Spring” (Blender Studio, CC BY)' } },
      { src: 'img/projects/bajalo-lista.webp', caption: { es: 'Descargas terminadas y un error explicado', ca: 'Descàrregues acabades i un error explicat', en: 'Finished downloads and a plain-language error' } },
    ],
    tags: ['Node.js', 'JavaScript', 'yt-dlp', 'FFmpeg', 'Server-Sent Events', 'esbuild', 'GitHub Actions', 'HTML', 'CSS', 'Git'],
    links: [
      // El .exe no está en el repositorio: lo trae del último Release de Runi4/bajalo
      // scripts/fetch-bajalo.js al publicar (y al hacer npm run fetch:bajalo).
      { kind: 'download', url: 'tools/descarga/Descargar%20videos.exe', file: 'Descargar videos.exe' },
      { kind: 'code', url: 'https://github.com/Runi4/bajalo' },
    ],
  },
  {
    id: 'centurymc',
    name: 'CenTuryMC',
    year: '',
    type: { es: 'Web de un servidor de Minecraft', ca: "Web d'un servidor de Minecraft", en: 'Minecraft server website' },
    summary: {
      es: 'Servidor de Minecraft en el que me encargué de las páginas web. La web sigue en línea en centurymc.es.',
      ca: 'Servidor de Minecraft en què em vaig encarregar de les pàgines web. La web continua en línia a centurymc.es.',
      en: 'A Minecraft server where I took care of the websites. The site is still live at centurymc.es.',
    },
    images: [{ src: 'img/projects/centurymc.webp', caption: { es: 'Logo de CenTuryMC', ca: 'Logotip de CenTuryMC', en: 'CenTuryMC logo' } }],
    tags: [{ es: 'Diseño web', ca: 'Disseny web', en: 'Web design' }, 'Minecraft'],
    links: [{ kind: 'live', url: 'https://centurymc.es' }],
  },
];

// Cifras de "Sobre mí".
export const STATS = [
  { value: 3, key: 'about.stat.jobs' },
  { value: 2, key: 'about.stat.fp' },
  { value: 3, key: 'about.stat.langs' },
  { value: 1, key: 'about.stat.game' },
];

// Devuelve el texto en el idioma pedido: acepta un texto suelto o { es, ca, en }.
export function pick(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value[lang] ?? value.es ?? '';
}
