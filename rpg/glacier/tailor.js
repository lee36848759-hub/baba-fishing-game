'use strict';
// One illustration per item; the same transparent art is used in the wardrobe,
// source guide, craft receipt, market and enhancement preview.
const GlacierTailor=(()=>{
 function icon(id){
  return 'rpg/glacier/items/'+id+'.webp';
 }
 // Paint only the fabric on each existing standby illustration. The pose mask
 // is indexed in source pixels and cached with the scene-lit sprite by BabaArt.
 const cuts={
  luffy:[259,465,'M0 0H160V40Q107 89 34 79H0Z M0 114L83 90L111 86L122 91Q103 117 131 131L149 151L174 209L215 303L207 314L137 328L116 330L44 315L0 296Z M0 430L14 439L17 448Q34 459 65 443L70 465H0Z M179 446Q211 461 229 429L255 437L259 465H177Z'],
  zoro:[337,462,'M0 55L86 78L147 72L222 73L202 144L183 165L206 217L238 230L337 248V462H0Z'],
  sanji:[149,469,'M0 76L24 69L42 66L64 71H149V180L135 185L124 201L104 181L123 229H149V469H0Z'],
  nami:[224,484,'M86 134L110 127Q130 156 137 183L162 243L105 250L49 245L57 200L83 192L90 169L86 162L85 157L96 150L88 150L92 142Z M0 423L47 425L39 436L0 432Z M0 474L11 457L32 456L41 467V484H0Z M156 431L199 422L199 435L157 439Z M159 454L187 458Q202 460 195 444L224 454V484H159Z'],
  robin:[194,479,'M102 71L130 72L137 101L117 110L149 184L123 176L103 175L83 180L94 158L81 139L96 103Z M72 196Q107 172 149 192L167 230L185 343L169 398L109 407L57 413L33 406L0 392V264Z M0 422L58 424L29 437L14 431L9 440L16 443L50 454V479H0Z M115 421H167V431L148 427L187 464V479H117L111 446L127 446L150 455L144 429H110Z'],
  usopp:[342,472,'M110 0H193L188 33L173 41L129 48Z M98 131L144 120L164 90Q151 120 180 134L194 167L223 185L212 218L246 256L320 299L294 343L239 376L190 345L118 378L53 350L15 338L30 223L96 175Z M0 391L69 404L163 431L257 396L326 393L342 402V472H0Z'],
  chopper:[167,285,'M39 24L67 0L115 0L132 26L136 58H167V99L135 101L134 91L66 136L25 156L10 124L23 95Q66 107 56 74L53 49Z M0 140L114 133Q98 143 103 168L116 163L139 176L147 174L160 221L148 233L119 244L99 236L85 244L50 235L26 214Z M98 195L121 166L139 192Z M43 272L53 265L53 277L78 277V285H43ZM123 278L150 279L151 261L167 268V285H124Z']
 };
 // A landing and the locker use the same front-facing illustration.
 const frontCuts={
  luffy:[251,507,'M0 0H251V95H139L148 85L151 72L156 75L151 63L157 66L152 59L160 57L152 50L159 52L150 44Q116 13 80 46L74 52L78 51L73 58L78 57L74 66L80 62L77 74L81 71L85 83L96 95H0Z M81 107L103 101L100 109Q96 121 111 140Q107 182 102 205L102 220Q121 222 139 220L134 190L127 140Q141 120 134 108L131 102L151 106L156 149L157 180L169 226L208 298L204 365L163 367L148 368L122 370L107 371L80 369L54 366L26 364L19 326L50 304L59 252L60 238L70 207L75 175L81 149Z M8 481L22 471Q46 470 51 483L52 490L61 487L61 483L68 483V507H0V493Q14 501 42 496Q52 491 45 486Q39 481 31 491L27 491Q26 476 11 481Z M19 475L29 483Q36 478 45 480Q37 474 19 475Z M158 486L163 481L166 487L175 489Q181 464 207 471L222 480L217 480Q205 475 203 488L199 489Q191 480 183 489L182 494Q203 500 233 490V507H158Z M181 480Q192 477 201 483Q206 476 214 477Q192 467 181 480Z'],
  zoro:[267,505,'M0 84H103L105 89Q99 92 100 108Q101 157 119 177Q141 156 146 111Q148 93 141 89V83H212V171L207 171Q185 173 187 204L267 206V505H0V310L39 303L51 282L56 276L60 267L70 257L78 249L88 238L110 191Q112 180 101 181L94 189L86 205L97 169Q97 160 92 160Q85 160 85 168L71 206L74 169Q73 160 68 160Q60 160 60 169L59 211L53 212L48 205Q42 199 27 198H0Z'],
  sanji:[236,504,'M0 83H84V89L94 97L100 107L106 98L118 89V82H192L201 156Q192 169 204 183L211 187L236 186V504H0V291L24 301L45 297L45 263L33 259Q20 254 8 261H0Z'],
  nami:[227,512,'M82 110Q76 120 77 131Q78 148 98 148Q116 148 118 132L114 110L121 113L125 132Q137 153 129 166Q120 184 120 197L138 222L154 270Q99 286 44 270L60 223L76 198Q75 181 65 166Q57 154 69 132L75 114Z M17 446Q27 454 46 448V459L44 460L49 512H0V491L10 480L12 481Q34 476 41 487L43 461L40 459L20 457L16 455Z M0 499Q28 508 39 500Q36 485 14 490L0 497Z M141 446Q158 456 170 446L174 455L168 458L148 461L145 462L150 488Q157 476 181 481L196 491V512H138Z M153 500Q161 509 195 499L188 490Q161 485 153 500Z'],
  robin:[206,487,'M72 77L79 75L76 87L74 98Q70 111 91 132Q112 109 106 96L105 84L101 75L116 78L114 85L133 93L143 121L129 126L119 150L116 157L116 165L123 188L93 192L91 180L89 192L60 189L67 169L67 154L57 140L51 126L38 121L46 95L67 87L67 79Z M50 200Q86 205 116 199Q121 189 134 195L151 247L185 406L137 418L135 413L135 350L131 318L131 277L129 307L118 369L115 390L118 413L110 426L54 425L49 416L24 412L10 411L0 403L0 376L34 307L41 305L41 270L44 225Z M21 429Q33 433 47 430V438L24 436Z M0 463L14 460Q32 459 37 468L45 438L51 460V487H0Z M1 478Q18 485 34 478Q26 465 8 469Z M115 430Q127 433 141 429L143 437L117 438Z M112 438L119 438L116 450L125 469Q140 455 156 462L171 481V487H110Z M132 477Q143 484 164 479L156 470Q140 464 132 477Z'],
  usopp:[261,491,'M74 0H158L155 60L151 67L147 45Q142 29 117 31Q91 30 87 48L80 65L78 48Z M84 102L96 97L109 128H137L138 96L150 100V127L155 142L158 181L167 210Q211 224 201 277L217 378L193 383Q159 394 139 389L111 388L85 390L51 387L24 383L19 333L55 278L70 222L73 184L78 146L84 127Z M0 414L44 418L43 422L61 425L65 417L81 422L86 491H0Z M143 427L165 417L169 425L190 422L189 416L226 414L261 491H143Z M198 186Q185 171 192 157L225 148Q220 160 234 165L218 178Z'],
  chopper:[232,300,'M63 0H174C171 26 163 54 181 80L180 86L221 111L216 154L156 159L167 148L169 121Q117 78 65 121L68 145L80 159L12 151V113L50 85L50 79Q70 57 63 0Z M96 162L104 163Q85 196 81 215Q118 222 154 215L149 203L131 163L139 162Q150 176 157 208L157 220L161 250Q145 259 129 255L111 254L105 257L79 252L80 216L75 211L79 197L86 186L90 170Z M61 296L70 285Q86 277 99 292L99 300H61Z M149 292Q166 276 181 292V300H150Z']
 };
 // Coordinates are relative to a single cast frame at height 360.
 // The lightweight loading poster uses the first frame's silhouette.
 const castCuts={
  luffy:[162,
   'M0 0H162V35L135 65L98 66L81 71L56 68L0 67Z M50 80L64 75L98 77Q93 95 104 117L112 159L146 242L107 256L83 258L0 253V152L46 103Z M0 326L16 326Q17 350 48 342L52 360H0Z M106 341Q136 352 139 325L162 334V360H105Z',
   'M0 0H162V31L119 47L118 76L93 78L62 84L0 76Z M48 90L60 86L98 87Q70 96 103 131L135 209L155 237L119 256L80 276L0 251V147Z M0 331L11 326Q10 350 41 334V360H0Z M86 341L114 342L122 327L133 327L162 344V360H90Z',
   'M0 0H162V31L112 40L101 61L75 76L0 71Z M37 80L57 76L86 72L101 113L127 212L136 237L94 255L67 260L0 248V139Z M0 327L17 326Q17 350 48 341L52 360H0Z M102 340L132 341L140 326L162 336V360H100Z',
   'M0 0H162V45L112 74L0 77Z M32 89L75 80L88 100L137 213L133 246L91 249L75 263L0 248V149Z M0 328L21 325Q20 350 50 341L55 360H0Z M103 319Q116 304 130 312L162 332V360H102Z'],
  zoro:[174,
   'M0 54L65 63L105 62L127 70L134 92L151 109L148 133L174 149V360H0Z M119 165L120 134L147 142L129 188L125 183Z',
   'M0 65L52 60L60 63L61 76L84 74L86 67L99 71L119 76Q134 75 147 90L174 120V360H0Z M112 164L110 132L138 138L125 181L120 176Z',
   'M0 55L54 51L61 58L61 69L85 68L89 58L100 61L114 51Q126 51 132 69L174 101V360H0Z M108 151L112 124L135 129L124 171L113 164Z',
   'M0 70L83 73L122 76L136 88L146 110L174 121V360H0Z M109 161L116 129L143 134L123 181L116 175Z'],
  sanji:[140,
   'M0 49L45 59L80 57L105 67L104 104L119 96L131 107L140 127V360H0Z',
   'M0 63L69 66L88 52L100 59L104 66L121 55L140 66V360H0Z',
   'M0 54L64 62L85 42L94 49L98 41L115 46L140 56V360H0Z',
   'M0 65L39 68L83 64L93 81L105 78L113 88L140 103V360H0Z'],
  nami:[140,
   'M99 83L105 104L95 114L86 112L86 131L96 154L116 184L71 191L54 190L13 185L45 145L62 134L77 131L81 121L89 114L95 97Z M0 308L40 312V321H0Z M0 334Q25 328 40 338V360H0Z M92 312L123 310V319L92 322Z M92 335Q111 330 130 339V360H91Z',
   'M90 83L96 95L84 114L94 105L85 138L83 155L107 191Q75 215 23 199L19 170L44 153L56 151L64 141L75 143L82 119L74 119L84 102Z M10 309L39 313V322L10 317Z M5 337Q27 328 52 341V360H5Z M78 310L117 312V322L78 318Z M73 334Q91 331 113 340L121 331L140 345V360H78Z',
   'M84 76L90 86L101 97L92 106L84 108L77 111L77 119L92 108L84 137L112 181L70 190L19 185L31 159L44 146L60 142L72 131L73 118L84 105Z M0 310H42V319H0Z M0 335Q21 329 45 336V360H0Z M95 311L135 309V318L95 322Z M95 334Q116 330 135 338V360H95Z',
   'M85 82L91 89L90 112L83 128L83 135L103 188L77 187L54 186L28 181L16 193L11 167L39 144L62 140L78 125L79 113L84 105Z M20 310L58 304V313L19 319Z M18 332Q31 321 58 327V360H11Z M93 310L122 304L124 313L96 317Z M92 331Q112 321 136 332V360H91Z'],
  chopper:[240,
   'M72 6L170 6Q156.5 58 185 89Q174 96.5 178.5 113.5Q190 112.5 199.5 100.5L217.5 108L213 164L168 159Q121 169.5 70 159.5L20 160.5L22 95L40.5 101.5Q47 113 60.5 114Q66 101 55.5 94.5Q87 60 72 6ZM71 178.5L142 178.5L156.5 184L146 187.5Q147.5 201.5 155.5 213.5L159.5 236.5L151.5 250L176 250L175 303.5L60.5 303.5L60.5 250L86.5 250Q73.5 231.5 92 195.5Q91 187.5 96.5 182.5ZM53.5 319.5L73.5 324Q60 339 67 349Q83.5 351.5 100.5 345.5L104 358.5L42 358ZM130.5 346.5Q153 351.5 171 349Q178 339.5 164.5 324L202.5 319.5L202 359L130.5 359Z',
   'M71 5L166.5 5Q155 57 186.5 88.5Q177 100.5 183 110.5Q196.5 108 201.5 95L230 99.5L215.5 140Q202.5 158.5 158 164.5Q121.5 170.5 77 165L27 166.5L23.5 119L45.5 113.5Q54.5 123.5 66 122.5Q70 106.5 60 101Q86.5 67.5 71 5ZM95.5 183L126.5 182Q145 176.5 158 183.5Q145.5 184.5 145.5 205L146.5 226Q158.5 219.5 162 208L174 208L165.5 220.5Q158 231.5 143.5 237L140 247.5L171.5 250.5L198 277L153.5 312L56 304L58 198ZM50.5 319.5L84.5 324Q73 330.5 81 349Q101 351 115 343L119 359.5L47 359.5ZM139 343.5Q151 351 182 349.5Q191 333.5 177 323L209.5 320.5L209.5 358L139 358Z',
   'M67.5 1L164 1Q153.5 56 184 81Q175 97 184 100.5Q195 98.5 199.5 87L227 85L228.5 123L207.5 124Q168 163.5 93 160L23.5 155L26.5 106.5L47.5 106Q55 115.5 67.5 115Q72 103 60.5 95.5Q84.5 54.5 67.5 1ZM96 176Q125 163.5 152 168L167.5 166.5Q155.5 178.5 161.5 190L167 211.5Q176 203 176 191.5L183 190.5Q182.5 209.5 166.5 222L162 235L191 235L199 280.5L145.5 300L112.5 294L73 284L75 196.5ZM57 318.5L85.5 321.5Q74.5 331.5 81.5 347.5Q106.5 348.5 115.5 344L119.5 357L54.5 357ZM145.5 342.5Q156 353 187.5 350Q196 341 181.5 324.5L212.5 320L212.5 358.5L147 358.5Z',
   'M71 7L168.5 6Q151.5 67 179.5 96Q172 103.5 177.5 116Q187 116.5 196.5 104.5L221 106L211.5 158.5L170 160Q123.5 173 70 164L23 163.5L23 107.5L45 108Q52 118.5 65.5 119.5Q69 105.5 59.5 101Q88.5 59.5 71 7ZM66.5 183.5Q104 168 130 178Q143.5 173.5 153.5 180.5Q134 180.5 135.5 202L136 218Q147 214.5 148 206L155.5 206.5Q153 222 130.5 230L127 236.5Q142.5 238 152.5 248L173.5 289L153.5 298L149 283Q137 279.5 122.5 290L129 305L99.5 303.5L99.5 292L54 292.5L47.5 209.5ZM47 315L76 321Q65.5 330.5 71.5 346Q93.5 348.5 108 342L108.5 357.5L47 357.5ZM128.5 350.5Q133.5 318 151 321Q163.5 321 168.5 333L169.5 326L186 331L186 358.5L128.5 358.5Z'],
  robin:[140,
   'M45 76.5Q35 100.5 36 123.5L48.5 134.5L55.5 141.5L56 137.5L71.5 144.5L67.5 137.5L77 142L76 133.5L82 137Q96 93 88.5 70L115.5 70L102 98.5L93.5 101L94 120L99 145Q71.5 149 37.5 144.5L20.5 94.5L24.5 69.5L45 70ZM10 140.5L40 149L41 153Q67.5 159 99 152.5L95 147L128 152.5L130 303.5L7 307.5ZM12.5 313L57.5 316.5L57 319.5L34.5 321L34 339L27.5 345.5L27.5 349.5L34.5 340.5Q35.5 330.5 50 334.5L60 326.5L58.5 359L15.5 359ZM75.5 315L111 315L109.5 320L87 321Q83.5 333.5 88 338.5Q96.5 329.5 103.5 334.5L110 346L112 344L104.5 327L123 332.5L122 359L72 359Z',
   'M37.5 66Q20 119 44 138L47 146L50.5 140.5L59.5 146.5L57 140.5L67.5 147L64.5 138.5L72 141.5L71.5 134.5Q84.5 105.5 81.5 86.5L81 72.5Q101.5 63 101 86.5L93.5 96L103 110.5L85 137.5L89 152.5Q59.5 156 31.5 150.5L12.5 105.5ZM9 148.5L38 153L34 156.5Q51.5 165 90.5 160.5L89 155.5L119.5 157.5L130.5 309.5L99.5 310.5L101.5 294L83.5 292.5L82.5 311L45 310.5L49.5 302.5L30.5 302.5L30 309.5L8.5 309.5ZM27.5 310L47 312.5L47 318L26 315L24.5 335Q31 325 43.5 333L59.5 323L57.5 356L6.5 357L11.5 333.5L20.5 328.5L20 341.5L24 335ZM64 314.5L97 316.5L97 322L79 320.5L73.5 332.5Q85.5 332.5 94.5 336.5L95 326L97.5 332.5L95.5 338.5L101.5 346L104 343.5L101 336L115 342L115.5 356.5L59 356.5Z',
   'M38.5 61Q25.5 102.5 41.5 126.5L49 137L49 129L61 138.5L58 131L66 136L65.5 128L74 133Q88.5 101 84.5 67Q95.5 56 105.5 74.5L108 83.5L93 101L94.5 123L91.5 144.5Q65.5 141 39.5 142L21 111.5ZM6 143L42.5 144.5L37.5 149.5L94.5 150.5L90.5 145L119.5 143L128.5 307L100 307.5L102.5 278.5L90 277.5L83.5 280L85.5 309L46.5 309.5L47 298L30 297.5L29 309L1 309.5ZM14.5 314.5L49 314L49 319L27.5 319L23.5 336.5L22 345L25.5 343Q28.5 329 45 333.5L62 329.5L59.5 358.5L10.5 358.5ZM70.5 309L85.5 309.5Q94 307.5 102.5 313L102.5 318Q94 312.5 84.5 315.5L81.5 327.5Q91 324.5 100 333L105.5 344L107.5 345L102 321L117 325.5L121 359L75.5 359Z',
   'M36.5 71.5Q17.5 107.5 30 128.5L40 136.5L39 132L47 138L45 130.5L54.5 137.5L53.5 128.5Q68 129.5 78.5 76.5L86 69L96 85Q98.5 102 86 103.5L86 113.5L72.5 138L76.5 149Q67 141 24 145L9.5 111.5ZM0 144L30.5 146.5L23 152Q53.5 147.5 77.5 154.5L75.5 149L102.5 148L110 308L91 306L90.5 277L73.5 276L71.5 278.5L75.5 306.5L41 310L43 293L25 296L27 310.5L0 312ZM10.5 314L45 314L44 318.5L26.5 319L22 336L19 344L23 342Q26 325.5 41.5 333.5L50.5 325.5L50 357.5L5 357.5ZM64.5 310L73.5 309.5Q80 299 92 308.5L92.5 315Q85 305 75 313.5L74 323.5Q83.5 315 91.5 323L99 341L101 342L93.5 321.5L111 321.5L112 359L63 359Z'],
  usopp:[172,
   'M40 3L132 3L129.5 60L107.5 55L107 47Q83.5 55.5 66.5 47.5L65.5 55.5L42.5 60ZM60 97L70.5 99.5L72.5 114.5L92 114.5L98.5 98.5L110 95.5L108 114L113.5 126L117.5 139L157.5 254L156 275L130 285L108.5 285L86.5 279.5L52 284L15.5 275L16 166L56.5 145.5L53.5 125.5L56.5 128L62 115ZM130 112L137.5 106L140 114Q148 104 155 113.5L146.5 134Q143 124.5 133 124ZM9 299.5L33 300.5L33 308.5L49.5 309L51 299.5L114 300.5L118.5 309.5L136 308L136 297L166 299L170 358L3.5 358Z',
   'M23 12.5L112.5 12.5L111.5 63L95.5 63.5L94.5 56Q73.5 66 54 57L54 66L34.5 68.5ZM50 107L59 110.5L60 124.5L73.5 124.5L81 109.5L93.5 106.5L87.5 124Q96.5 136 106 136.5L113.5 120L119 162.5L170 239L168.5 290L143.5 287.5Q137.5 273 120 280.5L119.5 292L48 288L48 280.5Q37 274.5 24.5 275.5L24 287.5L5.5 284L8.5 170L50 163L55 149L50 130ZM109 59L125 66.5L120 85.5L115 78.5L115 69.5L109.5 67.5ZM3 293.5L23 296.5L23.5 304L39.5 304.5L42 297.5L104.5 298.5L117.5 305Q131.5 304.5 138 307.5L143.5 301.5L169.5 307.5L169.5 359L3 359Z',
   'M29.5 6L110 6L103 60L92.5 58.5L90.5 49.5Q68.5 59.5 52 50.5L51.5 57.5L33.5 60.5ZM54 100L65 101.5L66.5 112L83.5 110.5L88.5 98L98 93L101.5 99L101.5 106.5Q108.5 117 116.5 119L118 101L164.5 256L160 282.5L125 281.5L89.5 275L66.5 288.5L45 289.5L52.5 281Q39.5 269.5 29 273L27.5 281.5L8.5 274.5L5 167.5L60 138.5ZM100 43.5L110 39Q118 40.5 122.5 50.5L114.5 62.5Q115.5 48 101 46ZM2.5 291.5L26 289.5L26 295Q40.5 293 48 304L58.5 304.5L110 297L121 300.5L123.5 307L139.5 307L142 299L168.5 300.5L169 358.5L3 358.5Z',
   'M31.5 20L109 20L112.5 68.5L92.5 68L92 57.5Q74.5 70 50 66L49.5 75L34 78.5ZM54 113L66.5 113.5L70 119.5L84.5 116L88 105L99 96L100.5 111Q106.5 120.5 117.5 124.5L118.5 114.5L124.5 141.5L155 240.5L156 275L124.5 283.5L80 282.5Q73.5 259.5 46.5 267L43.5 278L24 270L22 148.5L61.5 136.5ZM4 283L39 289Q53 287.5 59.5 301.5L69 298L112 295L121 307L135 305L137.5 294.5L167.5 297.5L167.5 358L3 358Z']
 };
 // Precompute the palettes. Each large cast strip is shaded in one pass.
 const snowPalette=Array.from({length:256},(_,light)=>{
  const amount=Math.min(1,Math.max(0,(light-14)/35))/255;
  const lit=1-Math.exp(-Math.max(light-32,0)/54),pearl=144+108*lit;
  return {amount,r:pearl-15+19*lit,g:pearl+2,b:pearl+20-18*lit};
 });
 // Ink-purple shadows, amethyst midtones and soft lilac highlights.
 const witchPalette=snowPalette.map(({amount},level)=>{
  const v=level/255,shine=v**4;
  return {amount,r:32+195*v+12*shine,g:7+55*v+130*shine,b:45+180*v+30*shine};
 });
 // Keep the darkest seams black, brighten the crimson folds and let only
 // the top of the highlight ramp reach molten gold.
 const ignionPalette=snowPalette.map(({amount},level)=>{
  const v=level/255,heat=Math.min(1,level/152),gold=v**9;
  return {amount,r:17+238*heat*(1.42-.42*heat),g:3+45*v*v+166*gold,b:14+12*v+60*gold};
 });
 // Small patches of the far shoulder, underarm or jacket still visible
 // beside the near sleeve. Red mask pixels shade skin only, keeping the
 // original contours, hair, shoulder straps and hands in front.
 const lining={
  luffy:[null,null,'M24 74H67V140H24Z','M18 89H65V140H18Z M105 103L151 126L127 139Z','M15 80H53V139H15Z','M12 82H46V147H12Z'],
  usopp:[null,'M152 93H206V144H152Z','M20 95H73V158H20Z M107 100H136V151H107Z','M30 105H65V157H30Z M90 108L133 118V155H90Z','M23 90H66V148H23Z M94 87H131V124H94Z','M25 100H68V160H25Z M95 106H127V134H95Z'],
  nami:[null,null,'M87 109H110V153H87Z','M78 98H104V148H78Z','M75 84H118V125H75Z','M74 93H104V132H74Z'],
  chopper:[
   'M78 158Q116 176 152 158L160 216Q119 225 74 215Z',
   'M112 133L142 132L148 200L94 218L99 173Z',
   'M58 185H171V249H58Z','M91 180H176V249H91Z',
   'M127 169H185V245H127Z','M122 182H175V252H122Z'
  ]
 };
 function fabric(hero,view,width,height,paths,palette){
  return ctx=>{
   const w=ctx.canvas.width,h=ctx.canvas.height;
   let data;
   try{data=ctx.getImageData(0,0,w,h)}catch{return}
   const area=document.createElement('canvas');area.width=w;area.height=h;
   const mask=area.getContext('2d');
   mask.scale(w/(width*paths.length),h/height);
   for(const [index,path] of paths.entries()){
    mask.fillStyle='#0f0';
    mask.fill(new Path2D(path),view==='back'?'nonzero':'evenodd');
    const inset=lining[hero]?.[view==='front'?0:view==='back'?1:2+index];
    if(inset&&palette!==snowPalette){
     mask.globalCompositeOperation='lighter';mask.fillStyle='#f00';
     mask.fill(new Path2D(inset));mask.globalCompositeOperation='source-over';
    }
    mask.translate(width,0);
   }
   const alpha=mask.getImageData(0,0,w,h).data,p=data.data;
   const crimson=palette===ignionPalette;
   const tone=hero==='sanji'?(crimson?2.35:1.75):hero==='zoro'?1.38:1;
   const cast=view==='cast',back=view==='back',pixelCount=4*w*h;
   for(let i=0;i<p.length;i+=4){
    if(!p[i+3]||!alpha[i+3])continue;
    const r=p[i],g=p[i+1],b=p[i+2],y=i/pixelCount;
    // Keep the bare skin at moving cuffs separate from gold cloth and soles.
    const panel=alpha[i]>127&&r>g*1.1&&g>b*1.05&&r>115&&b>r*.29;
    if(!panel&&!alpha[i+1])continue;
    if(!panel&&view!=='front'){
     const skin=r>g*1.11&&g>b*1.07&&r>158&&g>96&&b>54;
     if(hero==='luffy'&&skin&&((y>.64&&g-b<70&&b>g*.54)||(cast&&y>.2&&y<.39&&b>g*.52&&g-b<74)))continue;
     if(hero==='nami'&&skin&&((y>.55&&r>185&&b>74)||y<.4))continue;
     if(hero==='robin'&&(skin&&(y<.39||y>.85)||cast&&y<.408&&b-g<22))continue;
     if(hero==='usopp'&&skin&&(back?y>.125&&y<.255:y>.238&&r>190&&b>90))continue;
     if(hero==='chopper'&&(skin&&y>.49||cast&&y<.49&&r>g*1.15&&g>b*1.1))continue;
     if(hero==='zoro'&&skin&&y<.47)continue;
    }
    // Preserve brass fastenings on the torso without retaining yellow hats.
    if(!panel&&crimson&&y>.19&&y<.82&&r>137&&g>r*.6&&g<r*.91&&b<g*.58)continue;
    const level=((.36*r+.45*g+.19*b)*(panel?.52:tone)+.5)|0;
    const dye=palette[level>255?255:level],a=alpha[i+3]*dye.amount;
    const fibre=((((i>>2)*2654435761)>>>24)/255-.5)*9;
    p[i]=r+(dye.r+fibre-r)*a;
    p[i+1]=g+(dye.g+fibre-g)*a;
    p[i+2]=b+(dye.b+fibre-b)*a;
   }
   ctx.putImageData(data,0,0);
  };
 }
 // Stable callbacks let BabaArt reuse the painted atlas for every frame.
 function wardrobe(palette,trim){
  const painters=(data,view)=>Object.fromEntries(Object.entries(data).map(([id,[w,h,path]])=>[id,fabric(id,view,w,h,[path],palette)]));
  const coat=painters(cuts,'back'),front=painters(frontCuts,'front'),strip={},poster={};
  for(const [id,[w,...paths]] of Object.entries(castCuts)){
   strip[id]=fabric(id,'cast',w,360,paths,palette);
   poster[id]=fabric(id,'cast',w,360,[paths[0]],palette);
  }
  const dressed=new Map();
  function dyeFor(p){
   const base=(p.front?front:p.original?coat:p.inStrip?strip:poster)[p.hero];
   if(!base||!trim||typeof SnowOutfit==='undefined')return base;
   const cloth=trim.image();
   // Change painters exactly once when the matching cuff has decoded.
   if(!BabaArt.ready(cloth))return base;
   if(!dressed.has(base)){
    const {hero,front,original,inStrip}=p;
    const view=front?'front':original?'back':'cast';
    dressed.set(base,ctx=>{
     base(ctx);
     SnowOutfit.matchArms(ctx,hero,view,inStrip?4:1,cloth);
    });
   }
   return dressed.get(base);
  }
  return {coat,front,dyeFor,ready:trim?.ready,sleeves:trim?.pairs};
 }
 const snow=wardrobe(snowPalette);
 // Wrist centre, height, half-width and horizontal travel per pixel down the
 // forearm. Hand atlases have 512 × 640 cells. Never paint the rear palm.
 const wrists={
  luffy:  [[278,409,120,-.18],[244,428,107,.04],[208,430,121,.21]],
  nami:   [[288,411,103,-.18],[254,411,100,.02],[204,419,103,.20]],
  robin:  [[260,388,100,-.09],[243,419,100,.04],[188,399,100,.29]],
  sanji:  [[270,391,108,-.13],[260,430,119,.03],[211,430,122,.25]],
  zoro:   [[247,397,114,-.08],[260,408,115,.02],[199,407,112,.30]],
  usopp:  [[262,378,100,-.12],[252,441,115,-.03],[245,432,115,0],[269,368,130,-.13]],
  chopper:[[252,263,81,0],[254,258,80,0]]
 };
 // Paint the cloth, embroidered band and fur as one material before
 // scene lighting. Keep the trim above the stretchable end of each cell.
 function snowSleeve(ctx,long,style){
  const {ink,fabric,band,fold,gem}=style,gold='#f9ce6d';
  function gradient(colors){
   const g=ctx.createLinearGradient(-120,0,120,0);
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
   return g;
  }
  function shape(d,fill,stroke=ink,width=4){
   const p=new Path2D(d);
   ctx.fillStyle=fill;ctx.fill(p);
   if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(p)}
  }
  ctx.lineJoin='round';
  const pearl=gradient(fabric);
  shape('M-96 65 Q-118 93 -107 120 Q-125 143 -119 180 L-127 1100 H127 L119 180 Q124 145 107 113 Q115 92 96 65Z',pearl);
  shape('M-108 123 Q-49 92 31 112 Q-53 110 -118 159 L-77 126Z M108 110 Q46 123 6 162 Q72 126 111 134Z',fold,null);
  if(long){
   // Folds lie below the cuff on the continuous staff painting only.
   shape('M-115 368 Q-91 300 18 263 Q-47 265 -98 294 L-66 261 Q-94 272 -116 305Z M116 420 Q87 364 25 348 L62 374 Q-16 350 -46 366 Q76 387 114 471Z M-116 617 Q-57 537 46 521 Q-43 508 -87 543 L-66 504 Q-114 552 -116 617Z',style.shadow||'#7995b970',null);
   shape('M-91 362 Q-5 287 63 302 Q-27 316 -91 362 M87 470 Q33 413 -71 405 Q25 429 87 470',style.shine||'#ffffffae',null);
  }
  shape('M-105 31 Q-6 3 105 31 L108 104 Q0 74 -108 104Z',gradient(band),ink,5);
  shape('M-108 85 Q0 55 108 85 L108 98 Q0 68 -108 98Z',gold,'#78421c',3);
  for(let x=-84;x<=84;x+=42){
   const y=54+.00125*x*x;
   ctx.save();ctx.translate(x,y);ctx.rotate(.0025*x);
   shape('M-21 0 L0 -17 L21 0 L0 17Z',gem,gold,4);
   shape('M-6 0 L0 -8 L6 0 L0 8Z',style.core||'#dbffff',null);
   ctx.restore();
  }
  shape('M-112 13 Q-109 -2 -86 -1 Q-72 -14 -53 -8 Q-29 -20 -9 -13 Q12 -22 32 -13 Q60 -19 74 -6 Q98 -9 112 11 L115 31 Q119 56 98 58 L101 66 Q74 64 61 52 L54 58 Q37 55 25 45 L21 53 Q-2 51 -14 43 L-23 53 L-44 48 Q-56 59 -70 55 L-98 66 L-96 59 Q-118 57 -115 35Z',pearl);
  shape('M-113 18 L-98 38 L-95 18 L-77 49 L-83 30 L-53 49 L-70 50 L-91 59 L-87 50 Q-112 57 -113 18 M112 14 L98 39 L98 22 L78 53 L80 37 L57 51 L66 46 L95 59 L92 52 Q116 54 112 14',style.shadow||'#849fc295',null);
 }
 function gripSleeves(ctx,hero,paint,only){
  const cells=wrists[hero],count=ctx.canvas.width/512;
  // The alternate palm has one cell. The last two are mirrored grips.
  const poses=count===1?[1]:count===2?[0,1]:[0,1,2,null,3,0];
  for(let i=0;i<count;i++){
   if(poses[i]===null||only!==undefined&&poses[i]!==only)continue;
   const [x,y,r,drift]=cells[poses[i]];
   ctx.save();ctx.translate(i*512,0);
   ctx.beginPath();ctx.rect(0,0,512,640);ctx.clip();
   ctx.clearRect(0,y+55,512,640-y-55);
   ctx.transform(r/100,-drift*.55,drift,1,x,y);
   paint(ctx,false);ctx.restore();
  }
 }
 function staffSleeves(ctx,hero,paint,leftOnly=false){
  // The staff is painted in one piece. Its two wrists use the same landmarks
  // in the 960 × 1280 WebP and the higher resolution AVIF.
  ctx.save();ctx.scale(ctx.canvas.width/960,ctx.canvas.height/1280);
  for(const [x,y,tilt] of [[hero==='usopp'?397:375,hero==='usopp'?692:729,.59],[752,990,-.60]]){
   if(leftOnly&&tilt<0)continue;
   ctx.save();
   // The lower staff, including its blue pommel, crosses in front of the right sleeve.
   if(tilt<0)ctx.clip(new Path2D('M670 873 H960 V1280 H754 L773 1213 Q822 1196 800 1150 L777 1119 L750 1060Z'));
   ctx.translate(x,y);ctx.rotate(tilt);
   ctx.clearRect(-180,46,410,740);
   ctx.scale(hero==='nami'?.64:.74,.8);
   paint(ctx,true);ctx.restore();
  }
  ctx.restore();
 }
 // Only the snow suit uses the padded winter hand paintings.
 const winter={
  ink:'#344563',gem:'#16536a',fold:'#7a96be88',band:['#113753','#227796','#154870'],
  fabric:['#7794b7','#cbdff1','#ffffff','#eef6ff','#c7d9ee','#7f9ac0']
 };
 const winterCuff=(ctx,long)=>snowSleeve(ctx,long,winter);
 const sleeves=Object.fromEntries(Object.keys(wrists).map(hero=>[hero,{
  snow:true,grip:ctx=>gripSleeves(ctx,hero,winterCuff),staff:ctx=>staffSleeves(ctx,hero,winterCuff)
 }]));

 // The satin, leather and armour have different wrist-to-elbow widths.
 // Fit the opening to the hand, then extend only the far end of the sleeve.
 function fittedSleeves(name,opening){
  const leftOnly=name==='ivory';
  let image,forearm,staffArm;
  const src='rpg/hands/sleeves/'+name+'.webp'+(name==='guardian'?'?v=ivory-guard-1':'');
  function prepare(){
   image??=BabaArt.image(src);
   if(leftOnly)forearm??=BabaArt.image('rpg/hands/painted/nami.webp');
  }
  function ready(){prepare();return BabaArt.ready(image)}
  function fit(ctx,art,width,length){
   const w=art.naturalWidth||art.width,h=art.naturalHeight||art.height;
   // Keep wrist details at their original proportions. Spread the rest
   // of the folds over the forearm gradually, including on tall screens.
   const span=width/opening;
   let from=0,top=0;
   for(let i=1;i<=8;i++){
    const t=i/8,to=Math.round(h*.96*(1-(1-t)**2.15));
    const bottom=Math.round(t*length);
    ctx.drawImage(art,0,from,w,to-from,-span/2,top,span,bottom-top+.6);
    from=to;top=bottom;
   }
  }
  function paint(ctx,long){
   ctx.save();ctx.translate(0,-17);fit(ctx,image,leftOnly?190:220,long?1140:660);ctx.restore();
  }
  function support(ctx,scene,hoof,length=1390){
   // This palm is a separate painting, so use the cuff without the crank hand.
   const lit=BabaArt.material(image,scene,.9,undefined,'hands');
   ctx.translate(0,hoof?-52:-47);fit(ctx,lit,leftOnly?175:hoof?201:198,length);
  }
  const pairs=Object.fromEntries(Object.keys(wrists).map(hero=>{
   const hoof=hero==='chopper';
   // In the small fallback atlas the electric reel swaps the crank and palm.
   // Extend the last exposed skin above Robin's original purple cuff.
   function bareGrip(ctx){
    for(const [i,y] of (hero==='robin'?[560,560,560]:[429,431,467]).entries()){
     const x=i*512;
     ctx.clearRect(x,y,512,640-y);
     ctx.drawImage(ctx.canvas,x,y-3,512,3,x,y,512,633-y);
    }
   }
   const grip=ctx=>{
    if(leftOnly)bareGrip(ctx);
    gripSleeves(ctx,hero,paint,leftOnly?2:undefined);
   };
   const motorGrip=ctx=>{bareGrip(ctx);gripSleeves(ctx,hero,paint,1)};
   const staff=ctx=>staffSleeves(ctx,hero,paint,leftOnly);
   function bareStaff(ctx){
    staff(ctx);
    // Keep the original fist and staff in front of the lower forearm.
    ctx.save();ctx.scale(ctx.canvas.width/960,ctx.canvas.height/1280);
    ctx.clip(new Path2D('M736 1040L850 965H960V1280H782L806 1170L783 1129L760 1086Z'));
    ctx.clearRect(730,960,230,320);
    ctx.drawImage(staffArm,728,1040,232,240,665,955,302,334);
    ctx.restore();
   }
   function painted(ctx){
    // Separate the two forearms below the grip. The crank rotates
    // independently at x=470. Keep the fingers and the rod cutout intact.
    const left=hoof?382:hero==='usopp'?267:286,right=hoof?390:309;
    function arm(start,end,x,y,width,drift){
     ctx.save();
     ctx.beginPath();ctx.rect(start,0,end-start,ctx.canvas.height);ctx.clip();
     ctx.clearRect(start,y+47,end-start,ctx.canvas.height);
     ctx.transform(1,0,drift,1,x,y);
     fit(ctx,image,width,ctx.canvas.height-y+1);
     ctx.restore();
    }
    if(leftOnly){arm(0,470,185,321,174,-.01);return}
    arm(0,470,hoof?201:194,left,hoof?198:194,-.021);
    arm(470,ctx.canvas.width,hoof?742:736,right,hoof?198:190,.021);
   }
   function oneSleeve(ctx){
    painted(ctx);
    // The two right hands share the same pose. Use the bare forearm below
    // the bracelet, retaining each character's own fingers, palm and wrist.
    const w=ctx.canvas.width-470,h=ctx.canvas.height;
    ctx.save();ctx.beginPath();ctx.rect(470,332,w,h-332);ctx.clip();
    ctx.clearRect(470,372,w,h-372);
    const blend=ctx.createLinearGradient(0,332,0,372);
    blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000');
    ctx.globalCompositeOperation='destination-out';ctx.fillStyle=blend;
    ctx.fillRect(470,332,w,40);
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(forearm,479,475,w-9,forearm.naturalHeight-475,470,332,w-9,h-332);
    ctx.restore();
   }
   // Until the texture decodes, leave the original hands untouched.
   // The callback changes once on decode, refreshing the material cache
   // even when a timed match keeps the same gear for its entire duration.
   return [hero,{prepare,leftOnly,
    get bareGrip(){return leftOnly?bareGrip:undefined},
    get motorGrip(){return leftOnly&&ready()?motorGrip:undefined},
    get grip(){return ready()?grip:undefined},
    get staff(){
     if(!ready())return;
     if(!leftOnly)return staff;
     staffArm??=BabaArt.image('rpg/hands/staff/nami.webp');
     return BabaArt.ready(staffArm)?bareStaff:staff;
    },
    get painted(){return !ready()?undefined:leftOnly&&BabaArt.ready(forearm)?oneSleeve:painted},
    get support(){return ready()?support:undefined}
   }];
  }));
  return {
   pairs,
   image(){prepare();return image},
   async ready(){
    prepare();
    if(!ready())await image.decode().catch(()=>{});
    return BabaArt.ready(image);
   }
  };
 }
 const witch=wardrobe(witchPalette,fittedSleeves('witch',.60));
 const ignion=wardrobe(ignionPalette,fittedSleeves('ignion',.60));
 const dyed={witch,ignion};
 // Match SoulOutfit's frontArms and rearArms. Only Sanji wears bracers.
 const guardian={
  luffy:{},chopper:{},usopp:{},zoro:{},
  sanji:fittedSleeves('guardian',.63).pairs.sanji
 };
 const soulSleeves={ivory:fittedSleeves('ivory',.58).pairs,guardian};
 const santaSleeves=fittedSleeves('santa',.68).pairs;
 // Only a complete costume replaces the body, headwear or fishing sleeves.
 // Set auras and bonuses are evaluated independently of the costume.
 function styleFor(c){
  if(!c)return null;
  if(RPG.hasSantaSet?.(c))return 'santa';
  if(RPG.soulForm?.(c))return 'souls';
  return RPG.snowCount(c)===4?'snow':null;
 }
 function bodyFor(style){
  if(style==='santa')return SantaOutfit;
  if(style==='souls')return SoulOutfit;
  if(style==='snow')return typeof SnowOutfit!=='undefined'?SnowOutfit:snow;
 }
 function fightSleeves(c){
  const style=styleFor(c);
  if(!style)return;
  const set=style==='santa'?santaSleeves:style==='souls'?soulSleeves[RPG.soulForm(c)]:sleeves;
  const pair=set?.[c.hero];
  pair?.prepare?.();
  return pair;
 }
 // The locker needs an actual image so wings, grips and shadows can use
 // its natural dimensions. Never replace or tint the shared base asset.
 const portraits=new Map();
 async function portrait(hero,src,face,style){
  const outfit=bodyFor(style);
  if(!outfit)return src;
  if(outfit.ready)await outfit.ready();
  const paint=outfit.dyeFor({hero,front:face,original:true});
  if(!paint)return src;
  if(!portraits.has(paint)){
   const result=new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>{
     try{
      const canvas=document.createElement('canvas');
      canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0);paint(ctx);
      resolve(canvas.toDataURL());
     }catch(error){reject(error)}
    };
    image.onerror=reject;
    image.src=src;
   });
   portraits.set(paint,result.catch(()=>{portraits.delete(paint);return src}));
  }
  return portraits.get(paint);
 }
 const SetStardust=(()=>{
  const palettes={
    snow:['#efffff','#85f5ff','#27bfff','#0064d2'],
    souls:['#fffde9','#ffedb8','#aadaff','#5372cc'],
    captain:['#fff8e1','#ffb389','#ff4b41','#bc193d'],
    santa:['#fff5df','#ffb683','#ff364b','#b21a45'],
    ignion:['#ffffd3','#ffce52','#ff7326','#e62112'],
    poseidon:['#eefffa','#93ffda','#18efb0','#009388'],
    witch:['#fff4fe','#f8c7ff','#cf80ff','#7c3bd6']
  };
  const tiles=new Map(),tau=2*Math.PI;
  function tile(n,fn){
    const img=document.createElement('canvas');
    img.width=img.height=n;const g=img.getContext('2d');g.translate(n/2,n/2);g.scale(n/2,n/2);
    fn(g);return img;
  }
  function halo(g,stops){
    const s=g.createRadialGradient(0,0,0,0,0,1);
    for(const [k,c] of stops)s.addColorStop(k,c);
    g.fillStyle=s;g.fillRect(-1,-1,2,2);
  }
  function textures(key){
    if(tiles.has(key))return tiles.get(key);
    const [ice,light,bright,cold]=palettes[key];
    const glow=tile(112,g=>halo(g,[[0,light+'b5'],[.31,bright+'85'],[.65,bright+'36'],[1,cold+'00']]));
    const dust=tile(48,g=>halo(g,[[0,'#ffffff'],[.155,ice],[.26,light+'f0'],[.4,bright+'9d'],[.65,bright+'37'],[1,cold+'00']]));
    const sparkle=tile(96,g=>{
      halo(g,[[0,'#ffffff'],[.07,ice],[.14,light+'f5'],[.26,bright+'ae'],[.5,bright+'3b'],[1,cold+'00']]);
      for(let i=0;i<2;i++){
        g.save();g.scale(i?.72:.94,i?.91:1);
        g.beginPath();g.moveTo(0,-1);g.bezierCurveTo(.035,-.19,.085,-.06,.85,0);
        g.bezierCurveTo(.085,.06,.035,.19,0,1);g.bezierCurveTo(-.035,.19,-.085,.06,-.85,0);
        g.bezierCurveTo(-.085,-.06,-.035,-.19,0,-1);
        g.fillStyle=i?'#ffffff':light+'d9';g.fill();g.restore();
      }
    });
    const set={glow,dust,sparkle};tiles.set(key,set);return set;
  }

  const parts=[];
  function fract(v){return v-Math.floor(v)}
  // Each speck starts on the ellipse. Depth determines whether it passes
  // behind the legs or in front of the shoes.
  for(let n=0;n<68;n++){
    const glint=n%4===0;
    const seed=fract(n*.61803399+.39),angle=tau*fract(n*.41421356+.105);
    parts.push({glint,seed,cos:Math.cos(angle),sin:Math.sin(angle),speed:glint?2:2+Number(n%3===0),
      radius:glint?.015+.010*fract(n*.3147+.55):.006+.010*fract(n*.36+.2),
      reach:glint?.86+.14*fract(n*.25243+.26):.55+.46*fract(n*.3413+.93),
      phase:tau*fract(n*.72343+.26)});
  }
  function draw(g,key,h,t,still=false,rx=.29,knee=.34,front=false){
    if(!(h>0&&palettes[key]))return;
    const {glow,dust,sparkle}=textures(key);
    const time=(still?1.3:t)/6,wind=time*tau,opacity=g.globalAlpha;
    const [ice,light,bright,cold]=palettes[key],ry=.044+(rx-.29)*.08;
    const breath=.5+.5*Math.sin(2*wind);
    const rimY=-.009;
    g.save();g.scale(h,h);
    if(!front){
      g.globalAlpha=opacity*(.72+.13*breath);
      g.drawImage(glow,-rx*1.21,rimY-ry*1.8,rx*2.42,ry*3.6);
      g.beginPath();g.ellipse(0,rimY,rx,ry,0,0,tau);
      for(const [width,color] of [[.046,cold+"10"],[.037,cold+"12"],[.029,bright+"20"],[.022,bright+"30"],[.017,bright+"48"],[.011,bright+"67"],[.007,bright+"ab"],[.0047,light+"cb"],[.0026,ice]]){
        g.lineWidth=width;g.strokeStyle=color;g.stroke();
      }
      for(let i=0;i<4;i++){
        const a=i*tau/4+wind+.35;
        const x=rx*Math.cos(a),y=rimY+ry*Math.sin(a);
        const r=.013+.004*Math.cos(wind*3+i);
        g.globalAlpha=opacity*(.86+.12*Math.sin(2*wind+i));
        g.drawImage(glow,x-.042,y-.013,.084,.026);
        g.drawImage(sparkle,x-r,y-r,2*r,2*r);
      }
    }
    for(const p of parts){
      if((p.sin>0)!==front)continue;
      const age=fract(p.seed+time*p.speed), end=Math.min(1,(1-age)*6.1);
      const fade=Math.min(1,.24+age*9)*end*end*(3-2*end);
      const wave=wind+p.phase;
      const x=rx*p.cos*(1-.17*age)+age*(.032*Math.sin(age*4+wave)+.018*Math.cos(age*7+p.phase));
      const y0=rimY+ry*p.sin;
      const y=y0-(y0+knee*p.reach)*age*(1.18-.18*age);
      const flicker=.5+.5*Math.sin(wind*(p.glint?7:5)+p.phase+age*tau);
      const r=p.radius*(.68+.49*flicker)*(.5+.5*fade);
      g.globalAlpha=opacity*fade*(p.glint?.65+.35*flicker:.45+.55*flicker);
      g.drawImage(p.glint?sparkle:dust,x-r,y-r,2*r,2*r);
    }
    g.restore();
  }
  return Object.freeze({draw});
 })();
 function aurora(ctx,p,time,reduced,plum=false,santa=false,front=false){
  const key=santa?'santa':plum?'witch':'snow';
  const radius=Math.max(.278,p.width/p.height*.645);
  SetStardust.draw(ctx,key,p.height,time,reduced,radius,.39,front);
 }
 function setup({BABA,RPG}){
  const $=id=>document.getElementById(id);
  const npc=document.createElement('button');
  npc.type='button';npc.id='glacierTailor';npc.hidden=true;
  npc.setAttribute('aria-label','이누이트 장인에게 설원 방한복 제작');
  npc.setAttribute('aria-haspopup','dialog');npc.setAttribute('aria-controls','snowWorkshop');
  npc.innerHTML='<img loading="lazy" alt="" src="rpg/glacier/tailor.webp"><span>방한복 제작</span>';
  $('islandStage').append(npc);
  const dialog=document.createElement('dialog');
  dialog.id='snowWorkshop';dialog.setAttribute('aria-labelledby','snowTitle');
  dialog.innerHTML=`
   <div class="snowHeading"><div><h2 id="snowTitle">설원 방한복</h2><small id="snowOwner"></small></div>
    <button type="button" id="snowClose">닫기</button></div>
   <section id="snowMain">
    <p class="snowIntro">“고래가죽과 고래수염을 하나씩 가져오면 원하는 부위부터 만들어 드리지요.”</p>
    <div id="snowOptions" role="group" aria-label="부위 선택"></div>
    <div class="snowDetail"><b id="snowName"></b><p id="snowStats"></p></div>
    <div id="snowSet"><b></b><p>2부위　체력 소모 −10%</p><p>3부위　파워후킹 MAX 확률 +50%</p><p>4부위　결빙 면역 · 파워후킹 재사용 −1초</p></div>
    <div id="snowMaterials"></div>
    <button type="button" class="snowPrimary" id="snowCraft"></button>
   </section>
   <section id="snowCheck" hidden>
    <img alt=""><h3></h3><p></p><div><button type="button" id="snowCancel">취소</button>
    <button type="button" class="snowPrimary" id="snowConfirm">제작 확정</button></div>
   </section>
   <div role="status" aria-live="polite" id="snowMessage"></div>`;
  document.body.append(dialog);
  const close=$('snowClose'),confirm=$('snowCheck'),cancel=$('snowCancel'),accept=$('snowConfirm'),
   craft=$('snowCraft'),status=$('snowMessage'),main=$('snowMain'),options=$('snowOptions'),materials=$('snowMaterials');
  const here=()=>!!BABA.hero()&&$('location').value==='glacierRoad'&&RPG.level(BABA.hero())>=123;
  const available=()=>here()&&BABA.canSwitchPreset()&&!BABA.bagBusy()&&$('rpgPanel').hidden;
  let selected=RPG.glacierRecipes[0],request=null,busy=false;
  function sync(){npc.hidden=!here()}
  let lastFoot,lastSize;
  sync.place=(height,ground,h)=>{
   if(!(h>0))return;
   const foot=Math.round(1000*(1-ground/h)),size=Math.round(1000*height/h);
   if(lastSize!==size){lastSize=size;npc.style.setProperty('--tailor-size',size/10+'%')}
   if(lastFoot!==foot){lastFoot=foot;npc.style.setProperty('--tailor-foot',foot/10+'%')}
  };
  function show(checking){
   main.hidden=checking;confirm.hidden=!checking;dialog.scrollTop=0;status.replaceChildren();
  }
  for(const id of RPG.glacierRecipes){
   const b=document.createElement('button');
   b.type='button';b.dataset.part=id;b.innerHTML='<img loading="lazy" alt=""><b></b><small></small>';
   b.querySelector('img').src=BABA.shopImage(id);
   b.querySelector('b').textContent=RPG.goods[id].name;
   b.onclick=()=>{if(!busy&&!request){selected=id;render()}};
   options.append(b);
  }
  for(const id of RPG.glacierMaterials){
   const m=document.createElement('div');m.dataset.part=id;
   m.innerHTML='<img loading="lazy" alt=""><span><b></b><small></small></span><strong></strong>';
   m.querySelector('img').src=BABA.shopImage(id);
   m.querySelector('b').textContent=RPG.goods[id].name;
   m.querySelector('small').textContent=id==='whaleLeather'?'범고래':'흰긴수염고래';
   materials.append(m);
  }
  function render(){
   const c=BABA.hero();
   if(!c){dialog.close();return}
   const count=RPG.snowCount(c),gear=RPG.goods[selected];
   show(false);
   $('snowOwner').textContent=RPG.heroes[c.hero][0]+' · Lv.'+RPG.level(c)+' · 이누이트 장인의 작업실';
   for(const node of options.children){
    const id=node.dataset.part;
    node.setAttribute('aria-pressed',String(id===selected));
    node.querySelector('small').textContent=c[RPG.goods[id].type]===id?'착용 중':'보유 '+(c.bag[id]||0)+'개';
   }
   $('snowName').textContent=gear.name+' · 에픽 · Lv.'+gear.level;
   $('snowStats').textContent=gear.effect.split(' · 설원 2부위')[0].replace(/^에픽 의류 · /,'');
   $('snowSet').querySelector('b').textContent='착용 '+count+'/4 · 누적 효과'+(count===4?' · 빙하의 가호':'');
   [...$('snowSet').querySelectorAll('p')].forEach((line,i)=>line.classList.toggle('active',count>=i+2));
   const missing=[];
   for(const node of materials.children){
    const id=node.dataset.part,have=c.bag[id]||0;
    node.querySelector('strong').textContent=have+' / 1';node.classList.toggle('short',!have);
    if(!have)missing.push(RPG.goods[id].name);
   }
   craft.disabled=missing.length>0;
   craft.textContent=gear.name+' 제작하기';
   if(missing.length)status.textContent=missing.join(' · ')+' 부족';
  }
  npc.onclick=()=>{
   if(!available()||dialog.open)return;
   if(request?.expectedHero!==BABA.hero().hero)request=null;
   if(!request){
    selected=RPG.glacierRecipes.find(id=>!BABA.hero().bag[id])||selected;
    render();
   }
   dialog.showModal();dialog.scrollTop=0;
  };
  craft.onclick=()=>{
   if(!available()||busy||request||craft.disabled)return;
   const c=BABA.hero(),name=RPG.goods[selected].name;
   request={op:'glacierCraft',id:selected,expectedHero:c.hero,requestId:crypto.randomUUID()};
   show(true);
   confirm.querySelector('img').src=BABA.shopImage(selected);
   confirm.querySelector('h3').textContent=name+' 제작';
   confirm.querySelector('p').textContent=(c.bag[selected]?'이미 '+c.bag[selected]+'개 보유 중입니다. ':'')+
    '고래가죽과 고래수염을 1개씩 사용해 '+name+' 1개를 만듭니다.';
   cancel.textContent='취소';accept.textContent='제작 확정';cancel.focus();
  };
  cancel.onclick=()=>{if(!busy){request=null;render();craft.focus()}};
  accept.onclick=async()=>{
   if(!request||busy)return;
   if(!available()||BABA.hero().hero!==request.expectedHero){request=null;dialog.close();return}
   busy=close.disabled=accept.disabled=cancel.disabled=true;
   status.textContent='한 땀씩 바느질하고 있습니다…';
   try{
    const task=request;
    const result=await BABA.api('rpg',task);
    request=null;render();
    if(result.crafted!==task.id)throw Error('보관함에서 제작 결과를 확인해 주세요.');
    status.textContent=RPG.goods[result.crafted].name+' 제작 완료 · 보관함에서 착용하세요.';
    BABA.notifyCrafted(result.crafted,status);
   }catch(error){
    if(request&&['NETWORK','TRANSACTION_FAILED','SERVER_ERROR'].includes(error.code)){
     accept.textContent='같은 요청 재확인';cancel.textContent='돌아가기';
     status.textContent='응답이 끊겼어요. 같은 요청을 재확인해도 재료는 한 번만 차감됩니다.';
    }else{request=null;render();status.textContent=error.message}
   }finally{busy=close.disabled=accept.disabled=cancel.disabled=false}
  };
  close.onclick=()=>{if(!busy)dialog.close()};
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
  dialog.addEventListener('close',()=>{if(accept.textContent==='제작 확정')request=null;sync()});
  $('location').addEventListener('change',sync);
  sync();return sync;
 }
 return {icon,setup,aurora,patterns:{front:frontCuts,back:cuts,cast:castCuts},coat:snow.coat,dyeFor:snow.dyeFor,portrait,styleFor,bodyFor,sleeves,witch,ignion,soulSleeves,fightSleeves};
})();
