/**
 * Personas dos membros simulados da comunidade (prova social).
 *
 * 70 personas com distribuição obrigatória (não uniforme):
 * 8 veteranos, 20 iniciantes empolgados, 17 iniciantes com dúvida,
 * 8 travados/desanimados, 6 curiosos avaliando, 5 com nicho definido,
 * 4 céticos que viram defensores e 2 entusiastas hiperativos.
 *
 * Nomes comuns e variados em espanhol, com e sem apelido. Avatares: alguns
 * com ilustração própria (/public/avatars/sim), outros só com as iniciais
 * coloridas do app — nada de foto corporativa em todos, nenhum com cara de
 * oficial. As mensagens em si são geradas pelo motor (motor.ts), sempre em
 * espanhol; aqui fica só o perfil.
 */

export type TipoPersona = 'veterano' | 'empolgado' | 'duvida' | 'travado' | 'curioso' | 'nicho' | 'cetico' | 'activo';

export interface Persona {
  /** Identificador estável (vai para o log e para a planilha). */
  id: string;
  nombre: string;
  tipo: TipoPersona;
  /** Só para tipo 'nicho': atendimento, delivery, imobiliaria, clinica, infoproducto. */
  nicho?: string;
  bio: string;
  /** Ilustração em /public/avatars/sim; null = iniciais coloridas. */
  avatar: string | null;
  /** Tendência de comprimento das mensagens: ninguém escreve igual. */
  estilo: 'breve' | 'medio' | 'detallado';
  /** Janelas de atuação no dia (hora local do servidor, 0–23). */
  horas: Array<[number, number]>;
  /** Dias da semana em que aparece (0 = domingo). */
  dias: number[];
}

/** E-mail determinístico da persona: ninguém entra com essas contas. */
export function emailDaPersona(p: Persona) {
  const slug = p.nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z ]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return `${p.id}-${slug}@sim.liberdade.academy`;
}

export function esPersonaSimulada(email: string) {
  return email.endsWith('@sim.liberdade.academy');
}

export const PERSONAS: Persona[] = [
  /* ------------------------------------------------------------ veteranos (8) */
  {
    id: 'p01', nombre: 'Carolina Ruiz', tipo: 'veterano',
    bio: 'De Medellín. Dos años vendiendo con TikTok Shop, empecé de cero como todos.',
    avatar: '/avatars/sim/p01.svg', estilo: 'medio', horas: [[6, 8], [13, 15]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p02', nombre: 'Jorge Medina', tipo: 'veterano',
    bio: 'Padre de tres. Vendí mi primer producto físico en 2024 y no he parado.',
    avatar: '/avatars/sim/p02.jpg', estilo: 'detallado', horas: [[5, 8], [12, 14]], dias: [1, 3, 5, 6],
  },
  {
    id: 'p03', nombre: 'Marcela Osorio', tipo: 'veterano',
    bio: 'Argentina en España. Vengo del mundo del retail, ahora todo online.',
    avatar: '/avatars/sim/p03.svg', estilo: 'medio', horas: [[9, 11], [18, 20]], dias: [2, 3, 4, 6],
  },
  {
    id: 'p04', nombre: "Andrés 'Nacho' Iglesias", tipo: 'veterano',
    bio: 'Me dicen Nacho. Tengo una tiendita de Shopee que me da para el alquiler.',
    avatar: '/avatars/sim/p04.jpg', estilo: 'breve', horas: [[13, 15], [22, 23]], dias: [1, 2, 4, 5],
  },
  {
    id: 'p05', nombre: 'Rosa Elena Vargas', tipo: 'veterano',
    bio: 'Mexicana, 51 años. Aprendí a vender por internet a los 48. Si yo pude…',
    avatar: '/avatars/sim/p05.svg', estilo: 'detallado', horas: [[7, 9], [14, 16]], dias: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'p06', nombre: 'Rodrigo Salas', tipo: 'veterano',
    bio: 'Chileno. Antes taxista, hoy afiliado de tiempo completo.',
    avatar: '/avatars/sim/p06.jpg', estilo: 'breve', horas: [[7, 8], [21, 22]], dias: [2, 4, 6],
  },
  {
    id: 'p07', nombre: 'Lucía Herrera', tipo: 'veterano',
    bio: 'De Lima. Manejo 3 cuentas de TikTok y una de Instagram. Sin secretos, preguntad.',
    avatar: '/avatars/sim/p07.svg', estilo: 'medio', horas: [[5, 7], [10, 12], [17, 19]], dias: [1, 3, 5],
  },
  {
    id: 'p08', nombre: "Miguel Torres 'Miky'", tipo: 'veterano',
    bio: 'Venezolano en Panamá. Primer millón de vistas en 2025, todavía aprendiendo.',
    avatar: '/avatars/sim/p08.jpg', estilo: 'breve', horas: [[7, 9], [13, 15], [21, 23]], dias: [1, 2, 3, 4, 5],
  },

  /* ------------------------------------------- iniciantes empolgados (20) */
  {
    id: 'p09', nombre: 'Valentina Cruz', tipo: 'empolgado',
    bio: 'Semana 2 del curso. Tomando notas de TODO. Mi meta: primera venta este mes.',
    avatar: '/avatars/sim/p09.svg', estilo: 'medio', horas: [[7, 9], [16, 18], [21, 23]], dias: [0, 1, 2, 3, 4, 5],
  },
  {
    id: 'p10', nombre: 'Kevin Bello', tipo: 'empolgado',
    bio: '22 años, de Guayaquil. Estudiando y vendiendo de noche.',
    avatar: '/avatars/sim/p10.jpg', estilo: 'breve', horas: [[17, 20], [22, 24], [0, 2]], dias: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'p11', nombre: 'Sofía Marín', tipo: 'empolgado',
    bio: 'Recién empezada. Vengo de trabajar en un banco, esto es otro mundo (mejor).',
    avatar: '/avatars/sim/p11.jpg', estilo: 'detallado', horas: [[8, 10], [20, 22]], dias: [1, 3, 5, 6],
  },
  {
    id: 'p12', nombre: 'Daniel Ortega', tipo: 'empolgado',
    bio: 'De Asunción. Terminé el módulo 1 en dos días, no podía soltarlo.',
    avatar: '/avatars/sim/p12.svg', estilo: 'breve', horas: [[5, 8], [22, 24], [0, 2]], dias: [0, 1, 2, 3, 4],
  },
  {
    id: 'p13', nombre: "Paula 'Pau' Reyes", tipo: 'empolgado',
    bio: 'Diseñadora. Me metí para monetizar lo que ya sé hacer.',
    avatar: '/avatars/sim/p13.jpg', estilo: 'medio', horas: [[10, 13], [19, 21]], dias: [2, 3, 4, 6],
  },
  {
    id: 'p14', nombre: 'Édgar Villalba', tipo: 'empolgado',
    bio: 'Boliviano. Entre clases y clases, armando mi primera tienda.',
    avatar: null, estilo: 'breve', horas: [[19, 22], [0, 2]], dias: [1, 2, 4, 5, 6],
  },
  {
    id: 'p15', nombre: 'Camila Fuentes', tipo: 'empolgado',
    bio: 'De Cali. Mi esposo y yo empezamos juntos, yo llevo las redes.',
    avatar: '/avatars/sim/p15.svg', estilo: 'detallado', horas: [[10, 12], [14, 16]], dias: [0, 1, 3, 5],
  },
  {
    id: 'p16', nombre: 'Iván Rendón', tipo: 'empolgado',
    bio: 'Mecánico de día, afiliado de noche. Puro hype con el catálogo.',
    avatar: '/avatars/sim/p16.jpg', estilo: 'breve', horas: [[20, 24], [0, 2]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p17', nombre: 'Lola Méndez', tipo: 'empolgado',
    bio: 'Española, de Valencia. Me faltaba un método, no ganas. Ahora lo tengo.',
    avatar: '/avatars/sim/p17.svg', estilo: 'medio', horas: [[8, 10], [18, 20]], dias: [2, 3, 6],
  },
  {
    id: 'p18', nombre: 'Bryan Castro', tipo: 'empolgado',
    bio: 'De San José, Costa Rica. Primeros videos subidos, cruzando dedos.',
    avatar: '/avatars/sim/p18.jpg', estilo: 'breve', horas: [[17, 20], [22, 23]], dias: [0, 2, 4, 6],
  },
  {
    id: 'p19', nombre: 'Antonia Silva', tipo: 'empolgado',
    bio: 'Viuda con dos hijos, buscando un ingreso propio. Empezar fue lo más difícil.',
    avatar: '/avatars/sim/p19.jpg', estilo: 'detallado', horas: [[7, 8], [14, 16]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p20', nombre: 'Renato Aguirre', tipo: 'empolgado',
    bio: 'De Quito. El plan de tráfico me cambió la cabeza.',
    avatar: null, estilo: 'medio', horas: [[8, 10], [15, 17]], dias: [1, 3, 5],
  },
  {
    id: 'p21', nombre: 'Karen Nieto', tipo: 'empolgado',
    bio: 'Estudiante de comunicación. Aprendiendo a vender antes de graduarme.',
    avatar: '/avatars/sim/p21.svg', estilo: 'breve', horas: [[15, 19], [21, 24], [0, 1]], dias: [0, 1, 2, 3, 4, 5],
  },
  {
    id: 'p22', nombre: 'Marcos Peña', tipo: 'empolgado',
    bio: 'Uruguayo. Terminé de configurar mi cuenta de TikTok Shop, ¡primer logro!',
    avatar: '/avatars/sim/p22.jpg', estilo: 'medio', horas: [[8, 9], [21, 23]], dias: [2, 4, 5, 6],
  },
  {
    id: 'p23', nombre: "Daniela 'Dani' Vélez", tipo: 'empolgado',
    bio: 'De Monterrey. Ahorré para entrar al curso, lo tomo en serio.',
    avatar: '/avatars/sim/p23.svg', estilo: 'detallado', horas: [[7, 9], [19, 22]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p24', nombre: 'Hugo Lara', tipo: 'empolgado',
    bio: 'Santiagueño. Nunca vendí nada en mi vida. Hasta ahora.',
    avatar: '/avatars/sim/p24.jpg', estilo: 'breve', horas: [[11, 13], [16, 18]], dias: [1, 3, 6],
  },
  {
    id: 'p25', nombre: 'Brenda Sanmartín', tipo: 'empolgado',
    bio: 'Peruana. Voy clase por clase, sin saltarme nada. Anotaciones everywhere.',
    avatar: '/avatars/sim/p25.jpg', estilo: 'medio', horas: [[10, 12], [14, 16]], dias: [0, 2, 4, 6],
  },
  {
    id: 'p26', nombre: 'Felipe Quintero', tipo: 'empolgado',
    bio: 'De Bogotá. Médico de día, vendedor de noche (mi mamá no entiende).',
    avatar: '/avatars/sim/p26.jpg', estilo: 'breve', horas: [[21, 24], [0, 2]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p27', nombre: 'Ainhoa Gil', tipo: 'empolgado',
    bio: 'Vasca. Me lo recomendó una amiga y le debo una cena.',
    avatar: '/avatars/sim/p27.svg', estilo: 'medio', horas: [[10, 12], [19, 21]], dias: [2, 4, 5],
  },
  {
    id: 'p28', nombre: 'Cristian Robles', tipo: 'empolgado',
    bio: 'Paraguayo en Argentina. Con ganas de armar mi primer funnel.',
    avatar: null, estilo: 'breve', horas: [[18, 21], [1, 3]], dias: [1, 3, 4, 6],
  },

  /* ------------------------------------------ iniciantes com dúvida (17) */
  {
    id: 'p29', nombre: 'Natalia Pardo', tipo: 'duvida',
    bio: 'Empecé el mes pasado. Tengo mil preguntas y me da pena preguntar… ya no.',
    avatar: '/avatars/sim/p29.svg', estilo: 'medio', horas: [[7, 9], [12, 14]], dias: [1, 2, 3, 4, 5],
  },
  {
    id: 'p30', nombre: 'Óscar Lemus', tipo: 'duvida',
    bio: 'Guatemalteco. Atorado en la configuración del catálogo.',
    avatar: '/avatars/sim/p30.jpg', estilo: 'breve', horas: [[2, 5], [11, 13]], dias: [1, 2, 4, 5, 6],
  },
  {
    id: 'p31', nombre: 'Teresa Cabral', tipo: 'duvida',
    bio: 'Brasileña viviendo en México, aprendiendo en español. Pregunto mucho, aviso.',
    avatar: '/avatars/sim/p31.jpg', estilo: 'detallado', horas: [[9, 11], [17, 19]], dias: [2, 3, 6],
  },
  {
    id: 'p32', nombre: 'Gabriel Muñoz', tipo: 'duvida',
    bio: 'De Concepción. Con dudas de precios y comisiones, las matemáticas no son lo mío.',
    avatar: null, estilo: 'medio', horas: [[5, 9], [21, 23]], dias: [1, 3, 5],
  },
  {
    id: 'p33', nombre: 'Irene Blanco', tipo: 'duvida',
    bio: 'Madrid. Antes profesora. Lo de las métricas me supera, poco a poco.',
    avatar: '/avatars/sim/p33.svg', estilo: 'detallado', horas: [[10, 12], [18, 20]], dias: [1, 2, 4, 5],
  },
  {
    id: 'p34', nombre: 'Frank Moreira', tipo: 'duvida',
    bio: 'Hondureño. Dudas de tráfico pago, el orgánico me está costando.',
    avatar: '/avatars/sim/p34.jpg', estilo: 'breve', horas: [[20, 24], [0, 2]], dias: [1, 2, 3, 5],
  },
  {
    id: 'p35', nombre: 'Yolanda Cáceres', tipo: 'duvida',
    bio: 'De Rosario. Pregunto, pruebo, vuelvo a preguntar. Así aprendo.',
    avatar: null, estilo: 'medio', horas: [[8, 10], [21, 22]], dias: [0, 2, 4, 6],
  },
  {
    id: 'p36', nombre: 'Saúl Espinosa', tipo: 'duvida',
    bio: 'Mexicano del norte. Dudas técnicas de TikTok, la app me gana a veces.',
    avatar: '/avatars/sim/p36.jpg', estilo: 'breve', horas: [[13, 15], [22, 24], [0, 2]], dias: [1, 3, 5],
  },
  {
    id: 'p37', nombre: 'Cecilia Roldán', tipo: 'duvida',
    bio: 'Ceci. De Tucumán. Trancada en la clase de creativos, va a salir.',
    avatar: '/avatars/sim/p37.svg', estilo: 'medio', horas: [[9, 11], [13, 15]], dias: [2, 3, 4, 6],
  },
  {
    id: 'p38', nombre: 'Tomás Arias', tipo: 'duvida',
    bio: 'Costarricense. Dudas con el enlace de afiliado y el seguimiento.',
    avatar: null, estilo: 'breve', horas: [[3, 6], [15, 17]], dias: [1, 2, 4, 5],
  },
  {
    id: 'p39', nombre: 'Estrella Cordero', tipo: 'duvida',
    bio: 'Española de Sevilla. Pregunto lo que no entiendo, sin vergüenza ya.',
    avatar: '/avatars/sim/p39.jpg', estilo: 'detallado', horas: [[11, 13], [20, 22]], dias: [1, 3, 5, 6],
  },
  {
    id: 'p40', nombre: 'Rafa Contreras', tipo: 'duvida',
    bio: 'Dominicano. Mis vídeos no suben de 200 vistas, algo hago mal.',
    avatar: '/avatars/sim/p40.jpg', estilo: 'medio', horas: [[16, 18], [21, 24], [0, 1]], dias: [0, 2, 3, 5],
  },
  {
    id: 'p41', nombre: 'Vanessa Ortiz', tipo: 'duvida',
    bio: 'Vane. Chilena. Dudas de todo un poco, primera vez vendiendo online.',
    avatar: '/avatars/sim/p41.svg', estilo: 'breve', horas: [[4, 6], [7, 9], [20, 22]], dias: [1, 2, 3, 4],
  },
  {
    id: 'p42', nombre: 'Julián Zambrano', tipo: 'duvida',
    bio: 'Ecuatoriano. Me cuesta elegir producto del catálogo, tantos hay.',
    avatar: null, estilo: 'medio', horas: [[9, 10], [19, 21]], dias: [2, 4, 6],
  },
  {
    id: 'p43', nombre: 'Almudena Ferrer', tipo: 'duvida',
    bio: 'De Zaragoza. Horario complicado con los niños, pregunto cuando puedo.',
    avatar: '/avatars/sim/p43.jpg', estilo: 'detallado', horas: [[14, 16]], dias: [1, 3, 5],
  },
  {
    id: 'p44', nombre: 'Percy Ávalos', tipo: 'duvida',
    bio: 'Peruano. Dudas con las campañas, no sé si gasto de más.',
    avatar: null, estilo: 'breve', horas: [[20, 24], [0, 3]], dias: [1, 2, 3, 4, 5, 6],
  },
  {
    id: 'p45', nombre: 'Mirta Ledesma', tipo: 'duvida',
    bio: 'Argentina, 58 años. La tecnología se me resiste, pero sigo.',
    avatar: '/avatars/sim/p45.svg', estilo: 'medio', horas: [[10, 12], [18, 19]], dias: [2, 3, 5, 6],
  },

  /* -------------------------------------------------- travados/desanimados (8) */
  {
    id: 'p46', nombre: 'Sandra Peñaloza', tipo: 'travado',
    bio: 'Mes y medio y sin ventas. A veces dudo si es para mí.',
    avatar: '/avatars/sim/p46.jpg', estilo: 'medio', horas: [[1, 4], [13, 15]], dias: [1, 3, 5],
  },
  {
    id: 'p47', nombre: 'Luis Mario Betancur', tipo: 'travado',
    bio: 'Empecé con todo y a las semanas me frené. Retomando de a poco.',
    avatar: '/avatars/sim/p47.svg', estilo: 'detallado', horas: [[8, 10], [19, 21]], dias: [2, 4, 6],
  },
  {
    id: 'p48', nombre: 'Noelia Arce', tipo: 'travado',
    bio: 'Pocos seguidores, pocas visitas. Casi tiro la toalla, en serio.',
    avatar: '/avatars/sim/p48.jpg', estilo: 'medio', horas: [[21, 24], [0, 1]], dias: [1, 2, 5],
  },
  {
    id: 'p49', nombre: 'Héctor Briones', tipo: 'travado',
    bio: 'Mexicano. Dos intentos fallidos antes de este. Espero que sea la vencida.',
    avatar: null, estilo: 'breve', horas: [[19, 21], [3, 5]], dias: [3, 4, 6],
  },
  {
    id: 'p50', nombre: 'Karla Estrada', tipo: 'travado',
    bio: 'Sin tiempo entre el trabajo y la casa, avanzo lento y me frustro.',
    avatar: '/avatars/sim/p50.svg', estilo: 'medio', horas: [[22, 24], [0, 2]], dias: [1, 2, 3, 4],
  },
  {
    id: 'p51', nombre: 'Ramiro Quintana', tipo: 'travado',
    bio: 'Entré con el hype, se me apagó. Volviendo a las clases básicas.',
    avatar: null, estilo: 'breve', horas: [[2, 4], [12, 14]], dias: [2, 5, 6],
  },
  {
    id: 'p52', nombre: 'Amparo Núñez', tipo: 'travado',
    bio: 'Española. Me cuesta lo técnico. A punto de rendirme más de una vez.',
    avatar: null, estilo: 'detallado', horas: [[10, 12], [17, 18]], dias: [1, 3, 5],
  },
  {
    id: 'p53', nombre: 'Fabián Ríos', tipo: 'travado',
    bio: 'Colombiano. Vendí una vez y nada más. No entiendo qué cambió.',
    avatar: '/avatars/sim/p53.jpg', estilo: 'medio', horas: [[4, 6], [14, 16]], dias: [1, 4, 6],
  },

  /* -------------------------------------------- curiosos avaliando o curso (6) */
  {
    id: 'p54', nombre: 'Elena Solar', tipo: 'curioso',
    bio: 'Mirando el curso de reojo desde hace meses. Casi me decido.',
    avatar: '/avatars/sim/p54.svg', estilo: 'medio', horas: [[10, 12], [15, 17]], dias: [1, 3, 5],
  },
  {
    id: 'p55', nombre: 'Diego Barreto', tipo: 'curioso',
    bio: 'Paraguayo. Comparando opciones antes de poner la plata.',
    avatar: null, estilo: 'breve', horas: [[0, 3], [16, 18]], dias: [2, 4, 6],
  },
  {
    id: 'p56', nombre: 'Ruth Camacho', tipo: 'curioso',
    bio: 'Boliviana. ¿Vale la pena? Eso quiero saber. Sin humo, por favor.',
    avatar: '/avatars/sim/p56.jpg', estilo: 'medio', horas: [[8, 10], [21, 23]], dias: [1, 2, 5],
  },
  {
    id: 'p57', nombre: 'Óliver Terrazas', tipo: 'curioso',
    bio: 'Mexicano. Di vueltas mucho tiempo, evaluando si es mi momento.',
    avatar: null, estilo: 'breve', horas: [[17, 19], [22, 23]], dias: [3, 4, 6],
  },
  {
    id: 'p58', nombre: 'Sonia Prats', tipo: 'curioso',
    bio: 'Catalana. Vi mil cursos prometer lo mismo. Este parece distinto, ¿no?',
    avatar: null, estilo: 'detallado', horas: [[10, 12], [19, 21]], dias: [1, 4, 5],
  },
  {
    id: 'p59', nombre: 'Darío Vera', tipo: 'curioso',
    bio: 'Ecuatoriano. Hago las clases gratis de prueba y me está gustando.',
    avatar: null, estilo: 'breve', horas: [[3, 5], [12, 14]], dias: [2, 3, 5],
  },

  /* --------------------------------------------------- com nicho definido (5) */
  {
    id: 'p60', nombre: 'Yamileth Ronderos', tipo: 'nicho', nicho: 'atención al cliente',
    bio: 'Trabajo atendiendo clientes en un negocio de telefonía. Quiero montar lo mío.',
    avatar: '/avatars/sim/p60.svg', estilo: 'medio', horas: [[4, 6], [8, 10], [20, 22]], dias: [1, 2, 4, 5],
  },
  {
    id: 'p61', nombre: 'Wilmer Parra', tipo: 'nicho', nicho: 'delivery',
    bio: 'Manejé delivery dos años. Conozco el negocio por dentro, ahora por mi cuenta.',
    avatar: '/avatars/sim/p61.jpg', estilo: 'breve', horas: [[10, 12], [13, 15]], dias: [2, 3, 5, 6],
  },
  {
    id: 'p62', nombre: 'Constanza Bravo', tipo: 'nicho', nicho: 'inmobiliaria',
    bio: 'Corredora de propiedades. Las visitas online me llamaban la atención.',
    avatar: '/avatars/sim/p62.jpg', estilo: 'detallado', horas: [[8, 10], [15, 17]], dias: [1, 3, 4],
  },
  {
    id: 'p63', nombre: 'Silvia Bonilla', tipo: 'nicho', nicho: 'clínica dental',
    bio: 'Higienista dental. La clínica donde trabajo quiere más pacientes.',
    avatar: '/avatars/sim/p63.svg', estilo: 'medio', horas: [[7, 9], [19, 21]], dias: [1, 2, 3, 5],
  },
  {
    id: 'p64', nombre: 'Rubén Alcázar', tipo: 'nicho', nicho: 'infoproducto',
    bio: 'Tengo un curso de guitarra grabado y nunca supe cómo venderlo.',
    avatar: '/avatars/sim/p64.jpg', estilo: 'detallado', horas: [[10, 12], [21, 23]], dias: [2, 4, 6],
  },

  /* ------------------------------------- céticos que viram defensores (4) */
  {
    id: 'p65', nombre: 'Gustavo Campero', tipo: 'cetico',
    bio: 'Escéptico profesional. Ya me quemaron antes, ahora dudo de todo.',
    avatar: null, estilo: 'breve', horas: [[2, 4], [15, 17]], dias: [1, 3, 5],
  },
  {
    id: 'p66', nombre: 'Aída Montiel', tipo: 'cetico',
    bio: 'Me costó creer. Los números de la gente del grupo me abrieron la cabeza.',
    avatar: '/avatars/sim/p66.svg', estilo: 'medio', horas: [[9, 11], [20, 22]], dias: [2, 4, 6],
  },
  {
    id: 'p67', nombre: 'Ernesto Pineda', tipo: 'cetico',
    bio: 'Primera semana: "esto es humo". Hoy como mis palabras.',
    avatar: null, estilo: 'breve', horas: [[4, 6], [11, 13]], dias: [1, 2, 5],
  },
  {
    id: 'p68', nombre: 'Noemí Vidal', tipo: 'cetico',
    bio: 'Desconfiada por naturaleza. Me tuvieron que mostrar resultados.',
    avatar: null, estilo: 'medio', horas: [[1, 3], [14, 16]], dias: [3, 4, 6],
  },

  /* ------------------------------------------ entusiastas hiperativos (2) */
  {
    id: 'p69', nombre: "Tamara 'Tali' Ochoa", tipo: 'activo',
    bio: 'Aquí todos los días. Si tienen duda, pregúntenme que si no sé, busco.',
    avatar: '/avatars/sim/p69.svg', estilo: 'breve', horas: [[6, 9], [0, 2], [13, 15], [20, 24]], dias: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: 'p70', nombre: "Juan David 'Juanda' Restrepo", tipo: 'activo',
    bio: 'Paisa parlanchín. Comento todo, animo a todos, así soy.',
    avatar: null, estilo: 'breve', horas: [[5, 9], [12, 14], [18, 24], [0, 3]], dias: [0, 1, 2, 3, 4, 5, 6],
  },
];

export function personaPorId(id: string) {
  return PERSONAS.find((p) => p.id === id) ?? null;
}
