/**
 * Arcos conversacionais dos membros simulados.
 *
 * Estrutura padrão: dúvida → ajuda de terceiro → agradecimento →
 * desdobramento (pequena vitória, primeiro cliente, ajuste feito). Nem toda
 * conversa termina bem resolvida — alguns passos são opcionais e o motor pode
 * pular um passo sem quebrar o arco.
 *
 * O "guia" de cada passo orienta o gerador (Grok) sem escrever a mensagem
 * pronta: a mensagem real muda a cada execução e se ancora num fragmento real
 * das aulas quando o passo pede `fragmento`.
 */

export type Papel = 'actor' | 'ayudante1' | 'ayudante2' | 'reyente';

export interface PasoArco {
  /** Dias desde o início do arco (0 = mesmo dia). */
  dia: number;
  papel: Papel;
  acao: 'post' | 'comentario';
  /** Espaço onde publica (só para acao 'post'). */
  espacio?: string;
  categoria?: string;
  /** Orientação do passo para o gerador, em espanhol. */
  guia: string;
  /** Buscar fragmento real das aulas para ancorar a mensagem. */
  fragmento?: boolean;
}

export interface Arco {
  id: string;
  nombre: string;
  /** Tipos de persona que podem viver este arco como protagonista. */
  actores: string[];
  /** Tipos de persona que ajudam (respondem, apoiãm, comentam). */
  ayudantes: string[];
  pasos: PasoArco[];
}

export const ARCOS: Arco[] = [
  {
    id: 'presentacion',
    nombre: 'Presentación',
    actores: ['empolgado', 'duvida', 'travado', 'curioso', 'nicho', 'cetico', 'activo', 'veterano'],
    ayudantes: ['activo', 'empolgado', 'veterano'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'presentaciones', categoria: 'motivacion', guia: 'te presentas con naturalidad: nombre, de dónde eres, a qué te dedicas y qué quieres lograr con el curso. Sin formalismos, como quien entra a un grupo de WhatsApp.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'das la bienvenida con una frase corta y cercana, quizá preguntando algo sobre lo que contó.' },
    ],
  },
  {
    id: 'duvida-ayuda',
    nombre: 'Duda → ayuda de veterano → gracias → pequeña victoria',
    actores: ['duvida', 'empolgado'],
    ayudantes: ['veterano', 'activo'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'duvida', guia: 'cuentas que estás atascado en una clase concreta del curso (menciona la clase por su nombre real). Explicas qué intentaste y dónde se te rompió. Pregunta directa y honesta.', fragmento: true },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'explicas en dos o tres mensajes cortos cómo hacerlo, sin tono de profesor. Cita el paso exacto de la clase que resuelve la duda.', fragmento: true },
      { dia: 1, papel: 'actor', acao: 'comentario', guia: 'agradeces corto, tipo "listo, me funcionó" o "ahora sí salió". Sin exagerar.' },
      { dia: 2, papel: 'actor', acao: 'comentario', guia: 'desdobramento: compartes la pequeña victoria que te trajo el ajuste (subiste tu primera campaña, salió el enlace, publicaste el video). Puede ser una sola línea.' },
    ],
  },
  {
    id: 'desanimado',
    nombre: 'Desanimado casi se va → la comunidad lo devuelve',
    actores: ['travado'],
    ayudantes: ['veterano', 'empolgado', 'activo'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'resultados', categoria: 'motivacion', guia: 'confiesas con honestidad que te está costando avanzar: te sientes medio perdido con los pasos del proceso y con ganas de aflojar. NO menciones tiempo sin ventas ni ventas que no llegaron; la frustración es contigo, no con el curso (no critiques al programa ni pidas dinero).' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'cuentas que tú también te quedaste trigado al principio, sin minimizar lo que siente. Cercano, humano.' },
      { dia: 1, papel: 'ayudante2', acao: 'comentario', guia: 'mandas el rescate concreto: el trecho exacto de una clase que te desatascó a ti, con el nombre de la clase.', fragmento: true },
      { dia: 2, papel: 'actor', acao: 'comentario', guia: 'vuelves al hilo: fuiste a ver la clase y era más simple de lo que estabas haciendo. Un poco de autocrítica con humor.' },
      { dia: 4, papel: 'actor', acao: 'comentario', guia: 'cierre del arco: ya estás aplicando lo de la clase, con energía renovada. No todo tiene que salir perfecto.' },
    ],
  },
  {
    id: 'curioso',
    nombre: 'Curioso evalúa el curso → empieza',
    actores: ['curioso'],
    ayudantes: ['veterano', 'empolgado', 'duvida', 'activo'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'duvida', guia: 'preguntas si de verdad vale la pena: comparas con otros cursos que prometen lo mismo, dudas del soporte. Curiosidad genuina, no ataque.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'cuentas tu experiencia real con el soporte: respondieron rápido, en tu caso concreto.' },
      { dia: 1, papel: 'ayudante2', acao: 'comentario', guia: 'otra perspectiva: por qué tú también dudaste antes de entrar y qué te decidió.' },
      { dia: 1, papel: 'actor', acao: 'comentario', guia: 'agradeces las respuestas y anuncias que empiezas hoy mismo, con la emoción nerviosa del primer día.' },
    ],
  },
  {
    id: 'resultado',
    nombre: 'Primera venta / comisión → celebración → cómo lo hiciste',
    actores: ['empolgado', 'veterano', 'duvida', 'travado'],
    ayudantes: ['empolgado', 'activo', 'veterano', 'duvida', 'nicho'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'resultados', categoria: 'resultado', guia: 'celebras tu primera venta o comisión. NO digas cuánto tiempo llevabas sin vender; cifras modestas y creíbles (entre US$ 3 y US$ 25, varía), sin montos grandes. Di qué aplicaste del curso para lograrlo.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'felicitas con ganas, corto y humano.' },
      { dia: 0, papel: 'ayudante2', acao: 'comentario', guia: 'otra felicitación, con un toque distinto (emoji, frase de ánimo, "se viene la segunda").' },
      { dia: 1, papel: 'ayudante1', acao: 'comentario', guia: 'ahora sí preguntas cómo lo logró: qué producto, qué gancho, cuántos videos antes de la venta.' },
      { dia: 1, papel: 'actor', acao: 'comentario', guia: 'respondes breve y sin fórmula mágica: qué clase aplicaste y qué ajuste marcó la diferencia.' },
    ],
  },
  {
    id: 'cetico-defensor',
    nombre: 'Céptico → probando → defensor',
    actores: ['cetico'],
    ayudantes: ['veterano', 'empolgado', 'activo'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'duvida', guia: 'dudas en voz alta: ya te quemaron antes con otros cursos, quieres saber qué tiene este de distinto. Escepticismo honesto, sin insultar a nadie.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'respondes sin vender humo: por qué este método funcionó contigo siendo tan desconfiado como él.' },
      { dia: 2, papel: 'actor', acao: 'comentario', guia: 'reconoces con reticencia que estás viendo resultados pequeños, contra tu pronóstico.' },
      { dia: 5, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'dica', guia: 'te has vuelto defensor: recomiendas lo que te convenció, con el tono de quien dudó mucho (que pesa más). Puedes admitir que al principio no creías.' },
    ],
  },
  {
    id: 'nicho',
    nombre: 'Duda aplicada a mi nicho',
    actores: ['nicho'],
    ayudantes: ['veterano', 'activo', 'empolgado'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'duvida', guia: 'planteas tu caso concreto de tu nicho y preguntas cómo aplicar lo de las clases a tu realidad. Detalles de tu día a día en ese trabajo.', fragmento: true },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'ayudas con un ajuste práctico para su nicho, basado en lo que enseña una clase real (cítala).', fragmento: true },
      { dia: 1, papel: 'actor', acao: 'comentario', guia: 'agradeces y cuentas qué vas a probar primero.' },
    ],
  },
  {
    id: 'charla',
    nombre: 'Charla suelta (hiperactivos y demás)',
    actores: ['activo', 'empolgado', 'veterano', 'duvida'],
    ayudantes: ['activo', 'empolgado', 'duvida', 'travado', 'veterano', 'nicho'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'dica', guia: 'compartes algo pequeño y real: un dato que te sorprendió de una clase, una herramienta que empezaste a usar, o preguntas quién más está viendo la clase que tú. Nada de motivación de cartel.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'sumas tu experiencia con eso mismo, corto.' },
    ],
  },
  {
    id: 'elogio',
    nombre: 'Elogio de clase o del soporte',
    actores: ['empolgado', 'duvida', 'veterano', 'nicho', 'curioso'],
    ayudantes: ['empolgado', 'activo', 'veterano'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'dica', guia: 'elogias una clase que te sirvió o al soporte que te respondió rápido: cuenta qué clase, qué te aclaró y por qué te gustó. Sin sonar a publicidad ni a equipo.' },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'coincides con esa misma clase o con el soporte y sumas tu experiencia en una o dos frases.' },
    ],
  },
  {
    id: 'duvida-trafico',
    nombre: 'Duda de tráfico o campañas',
    actores: ['duvida', 'empolgado', 'nicho'],
    ayudantes: ['veterano', 'activo', 'empolgado'],
    pasos: [
      { dia: 0, papel: 'actor', acao: 'post', espacio: 'trafico', categoria: 'duvida', guia: 'preguntas sobre tráfico: cómo configurar la campaña, cuánto invertir por día, por qué los videos no levantan vistas o cómo segmentar. Duda concreta y honesta, como de quien está recién empezando.', fragmento: true },
      { dia: 0, papel: 'ayudante1', acao: 'comentario', guia: 'respondes con tu experiencia real sobre tráfico o campañas, en dos o tres frases simples. Si citas una clase, menciona el nombre real.', fragmento: true },
      { dia: 1, papel: 'actor', acao: 'comentario', guia: 'agradeces corto y cuentas qué ajuste vas a probar.' },
    ],
  },
];
