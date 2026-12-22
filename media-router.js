"use strict";

const ROOT = new URL(self.registration.scope);
const SETTINGS = {"release":"v9c876e555ffe0ccc","bases":["/unlock-media-morning-01/","/unlock-media-morning-02/","/unlock-media-morning-03/","/unlock-media-homework/","/unlock-media-classroom/"],"pages":["classroom/index.html","comic.html","courseware/index.html","courseware/units/B01-LS-U01.html","courseware/units/B01-LS-U02.html","courseware/units/B01-LS-U03.html","courseware/units/B01-LS-U04.html","courseware/units/B01-LS-U05.html","courseware/units/B01-LS-U06.html","courseware/units/B01-LS-U07.html","courseware/units/B01-LS-U08.html","courseware/units/B01-RW-U01.html","courseware/units/B01-RW-U02.html","courseware/units/B01-RW-U03.html","courseware/units/B01-RW-U04.html","courseware/units/B01-RW-U05.html","courseware/units/B01-RW-U06.html","courseware/units/B01-RW-U07.html","courseware/units/B01-RW-U08.html","courseware/units/B02-LS-U01.html","courseware/units/B02-LS-U02.html","courseware/units/B02-LS-U03.html","courseware/units/B02-LS-U04.html","courseware/units/B02-LS-U05.html","courseware/units/B02-LS-U06.html","courseware/units/B02-LS-U07.html","courseware/units/B02-LS-U08.html","courseware/units/B02-RW-U01.html","courseware/units/B02-RW-U02.html","courseware/units/B02-RW-U03.html","courseware/units/B02-RW-U04.html","courseware/units/B02-RW-U05.html","courseware/units/B02-RW-U06.html","courseware/units/B02-RW-U07.html","courseware/units/B02-RW-U08.html","courseware/units/B03-LS-U01.html","courseware/units/B03-LS-U02.html","courseware/units/B03-LS-U03.html","courseware/units/B03-LS-U04.html","courseware/units/B03-LS-U05.html","courseware/units/B03-LS-U06.html","courseware/units/B03-LS-U07.html","courseware/units/B03-LS-U08.html","courseware/units/B03-RW-U01.html","courseware/units/B03-RW-U02.html","courseware/units/B03-RW-U03.html","courseware/units/B03-RW-U04.html","courseware/units/B03-RW-U05.html","courseware/units/B03-RW-U06.html","courseware/units/B03-RW-U07.html","courseware/units/B03-RW-U08.html","courseware/units/B04-LS-U01.html","courseware/units/B04-LS-U02.html","courseware/units/B04-LS-U03.html","courseware/units/B04-LS-U04.html","courseware/units/B04-LS-U05.html","courseware/units/B04-LS-U06.html","courseware/units/B04-LS-U07.html","courseware/units/B04-LS-U08.html","courseware/units/B04-RW-U01.html","courseware/units/B04-RW-U02.html","courseware/units/B04-RW-U03.html","courseware/units/B04-RW-U04.html","courseware/units/B04-RW-U05.html","courseware/units/B04-RW-U06.html","courseware/units/B04-RW-U07.html","courseware/units/B04-RW-U08.html","courseware/units/B05-LS-U01.html","courseware/units/B05-LS-U02.html","courseware/units/B05-LS-U03.html","courseware/units/B05-LS-U04.html","courseware/units/B05-LS-U05.html","courseware/units/B05-LS-U06.html","courseware/units/B05-LS-U07.html","courseware/units/B05-LS-U08.html","courseware/units/B05-LS-U09.html","courseware/units/B05-LS-U10.html","courseware/units/B05-RW-U01.html","courseware/units/B05-RW-U02.html","courseware/units/B05-RW-U03.html","courseware/units/B05-RW-U04.html","courseware/units/B05-RW-U05.html","courseware/units/B05-RW-U06.html","courseware/units/B05-RW-U07.html","courseware/units/B05-RW-U08.html","courseware/units/B05-RW-U09.html","courseware/units/B05-RW-U10.html","feedback/index.html","homework-alpha.html","homework-pdfs/index.html","homework.html","index.html","morning-read/index.html","practice/index.html","practice/pe/b01-u01/comic.html","practice/pe/b01-u01/index.html","practice/pe/b01-u02/comic.html","practice/pe/b01-u02/index.html","practice/pe/b01-u03/comic.html","practice/pe/b01-u03/index.html","practice/pe/b01-u04/comic.html","practice/pe/b01-u04/index.html","practice/pe/b01-u05/comic.html","practice/pe/b01-u05/index.html","practice/pe/b01-u06/comic.html","practice/pe/b01-u06/index.html","practice/pe/b01-u07/comic.html","practice/pe/b01-u07/index.html","practice/pe/b01-u08/comic.html","practice/pe/b01-u08/index.html","practice/pe/b02-u01/comic.html","practice/pe/b02-u01/index.html","practice/pe/b02-u02/comic.html","practice/pe/b02-u02/index.html","practice/pe/b02-u03/comic.html","practice/pe/b02-u03/index.html","practice/pe/b02-u04/comic.html","practice/pe/b02-u04/index.html","practice/pe/b02-u05/comic.html","practice/pe/b02-u05/index.html","practice/pe/b02-u06/comic.html","practice/pe/b02-u06/index.html","practice/pe/b02-u07/comic.html","practice/pe/b02-u07/index.html","practice/pe/b02-u08/comic.html","practice/pe/b02-u08/index.html","practice/pe/b03-u01/comic.html","practice/pe/b03-u01/index.html","practice/pe/b03-u03/comic.html","practice/pe/b03-u03/index.html","practice/pe/b03-u04/comic.html","practice/pe/b03-u04/index.html","practice/pe/b03-u05/comic.html","practice/pe/b03-u05/index.html","practice/pe/b03-u06/comic.html","practice/pe/b03-u06/index.html","practice/pe/b03-u07/comic.html","practice/pe/b03-u07/index.html","practice/pe/b03-u08/comic.html","practice/pe/b03-u08/index.html","practice/pe/b04-u01/comic.html","practice/pe/b04-u01/index.html","practice/pe/b04-u02/comic.html","practice/pe/b04-u02/index.html","practice/pe/b04-u03/comic.html","practice/pe/b04-u03/index.html","practice/pe/b04-u04/comic.html","practice/pe/b04-u04/index.html","practice/pe/b04-u05/comic.html","practice/pe/b04-u05/index.html","practice/pe/b04-u06/comic.html","practice/pe/b04-u06/index.html","practice/pe/b04-u07/comic.html","practice/pe/b04-u07/index.html","practice/pe/b04-u08/comic.html","practice/pe/b04-u08/index.html","practice/pe/b05-u01/comic.html","practice/pe/b05-u01/index.html","practice/pe/b05-u02/comic.html","practice/pe/b05-u02/index.html","practice/pe/b05-u03/comic.html","practice/pe/b05-u03/index.html","practice/pe/b05-u04/comic.html","practice/pe/b05-u04/index.html","practice/pe/b05-u05/comic.html","practice/pe/b05-u05/index.html","practice/pe/b05-u06/comic.html","practice/pe/b05-u06/index.html","practice/pe/b05-u07/comic.html","practice/pe/b05-u07/index.html","practice/pe/b05-u08/comic.html","practice/pe/b05-u08/index.html","practice/pe/b05-u09/comic.html","practice/pe/b05-u09/index.html","practice/pe/b05-u10/comic.html","practice/pe/b05-u10/index.html","practice/preview-p1.html","practice/review.html","practice/speaking.html","practice/teaching.html","practice/vocabulary-homework.html","student-alpha.html","student.html","teacher-alpha.html","teacher.html","writing-review.html"],"shards":{"assets":"1-login-4043f6a4","assets/B2U01/pictures":"2","assets/B2U02/pictures":"3","assets/B2U03/pictures":"4","assets/B2U04/pictures":"5","assets/B2U05/pictures":"6","assets/B2U06/pictures":"7","assets/B2U07/pictures":"8","assets/B2U08/pictures":"9","assets/B3U01/pictures":"10","assets/B3U02/pictures":"11","assets/B3U03/pictures":"12","assets/B3U04/pictures":"13","assets/B3U05/pictures":"14","assets/B3U06/pictures":"15","assets/B3U07/pictures":"16","assets/B3U08/pictures":"17","assets/alpha/audio":"18","assets/classroom/audio":"19","assets/classroom/images":"20","assets/homework-vocabulary/media":"21","assets/lesson-dictation-audio-v1":"22","assets/preclass-vocabulary/media":"23","assets/stp1116/audio":"24","assets/stp1116/pictures":"25","assets/unlock-vocabulary/media":"26-pe-vd819153815067196","assets/vocabulary-feedback-v1":"27","assets/word-dictation-en-gb-v1":"28","assets/word-dictation-v1":"29","courseware/media/lesson-art":"30","courseware/runtime/base":"31","courseware/runtime/framed":"32","courseware/runtime/shared":"33","courseware/runtime/unit6":"34","courseware/visuals":"35","homework-pdfs":"36","homework-pdfs/alpha":"37","morning-read/checkpoints":"38","morning-read/podcasts":"39","morning-read/shared/podcast-portraits":"40","morning-read/spelling-assets/audio":"41","practice/data/classroom-vocabulary":"42","practice/speaking/b01-ls-u01-h1":"43","practice/speaking/b01-ls-u01-h2":"44","practice/speaking/b01-ls-u01-h3":"45","practice/speaking/b01-ls-u02-h1":"46","practice/speaking/b01-ls-u02-h2":"47","practice/speaking/b01-ls-u02-h3":"48","practice/speaking/b01-ls-u03-h1":"49","practice/speaking/b01-ls-u03-h2":"50","practice/speaking/b01-ls-u03-h3":"51","practice/speaking/b01-ls-u04-h1":"52","practice/speaking/b01-ls-u04-h2":"53","practice/speaking/b01-ls-u04-h3":"54","practice/speaking/b01-ls-u05-h1":"55","practice/speaking/b01-ls-u05-h2":"56","practice/speaking/b01-ls-u05-h3":"57","practice/speaking/b01-ls-u06-h1":"58","practice/speaking/b01-ls-u06-h2":"59","practice/speaking/b01-ls-u06-h3":"60","practice/speaking/b01-ls-u07-h1":"61","practice/speaking/b01-ls-u07-h2":"62","practice/speaking/b01-ls-u07-h3":"63","practice/speaking/b01-ls-u08-h1":"64","practice/speaking/b01-ls-u08-h2":"65","practice/speaking/b01-ls-u08-h3":"66","practice/speaking/b02-ls-u01-h1":"67","practice/speaking/b02-ls-u01-h2":"68","practice/speaking/b02-ls-u01-h3":"69","practice/speaking/b02-ls-u02-h1":"70","practice/speaking/b02-ls-u02-h2":"71","practice/speaking/b02-ls-u02-h3":"72","practice/speaking/b02-ls-u03-h1":"73","practice/speaking/b02-ls-u03-h2":"74","practice/speaking/b02-ls-u03-h3":"75","practice/speaking/b02-ls-u04-h1":"76","practice/speaking/b02-ls-u04-h2":"77","practice/speaking/b02-ls-u04-h3":"78","practice/speaking/b02-ls-u05-h1":"79","practice/speaking/b02-ls-u05-h2":"80","practice/speaking/b02-ls-u05-h3":"81","practice/speaking/b02-ls-u06-h1":"82","practice/speaking/b02-ls-u06-h2":"83","practice/speaking/b02-ls-u06-h3":"84","practice/speaking/b02-ls-u07-h1":"85","practice/speaking/b02-ls-u07-h2":"86","practice/speaking/b02-ls-u07-h3":"87","practice/speaking/b02-ls-u08-h1":"88","practice/speaking/b02-ls-u08-h2":"89","practice/speaking/b02-ls-u08-h3":"90","practice/speaking/b03-ls-u01-h1":"91","practice/speaking/b03-ls-u01-h2":"92","practice/speaking/b03-ls-u01-h3":"93","practice/speaking/b03-ls-u02":"94","practice/speaking/b03-ls-u02-h1":"95","practice/speaking/b03-ls-u02-h2":"96","practice/speaking/b03-ls-u02-h3":"97","practice/speaking/b03-ls-u03-h1":"98","practice/speaking/b03-ls-u03-h2":"99","practice/speaking/b03-ls-u03-h3":"100","practice/speaking/b03-ls-u04-h1":"101","practice/speaking/b03-ls-u04-h2":"102","practice/speaking/b03-ls-u04-h3":"103","practice/speaking/b03-ls-u05-h1":"104","practice/speaking/b03-ls-u05-h2":"105","practice/speaking/b03-ls-u05-h3":"106","practice/speaking/b03-ls-u06-h1":"107","practice/speaking/b03-ls-u06-h2":"108","practice/speaking/b03-ls-u06-h3":"109","practice/speaking/b03-ls-u07-h1":"110","practice/speaking/b03-ls-u07-h2":"111","practice/speaking/b03-ls-u07-h3":"112","practice/speaking/b03-ls-u08-h1":"113","practice/speaking/b03-ls-u08-h2":"114","practice/speaking/b03-ls-u08-h3":"115","practice/speaking/b04-ls-u01-h1":"116","practice/speaking/b04-ls-u01-h2":"117","practice/speaking/b04-ls-u01-h3":"118","practice/speaking/b04-ls-u02-h1":"119","practice/speaking/b04-ls-u02-h2":"120","practice/speaking/b04-ls-u02-h3":"121","practice/speaking/b04-ls-u03-h1":"122","practice/speaking/b04-ls-u03-h2":"123","practice/speaking/b04-ls-u03-h3":"124","practice/speaking/b04-ls-u04-h1":"125","practice/speaking/b04-ls-u04-h2":"126","practice/speaking/b04-ls-u04-h3":"127","practice/speaking/b04-ls-u05-h1":"128","practice/speaking/b04-ls-u05-h2":"129","practice/speaking/b04-ls-u05-h3":"130","practice/speaking/b04-ls-u06-h1":"131","practice/speaking/b04-ls-u06-h2":"132","practice/speaking/b04-ls-u06-h3":"133","practice/speaking/b04-ls-u07-h1":"134","practice/speaking/b04-ls-u07-h2":"135","practice/speaking/b04-ls-u07-h3":"136","practice/speaking/b04-ls-u08-h1":"137","practice/speaking/b04-ls-u08-h2":"138","practice/speaking/b04-ls-u08-h3":"139","practice/speaking/b05-ls-u01-h1":"140","practice/speaking/b05-ls-u01-h2":"141","practice/speaking/b05-ls-u01-h3":"142","practice/speaking/b05-ls-u02-h1":"143","practice/speaking/b05-ls-u02-h2":"144","practice/speaking/b05-ls-u02-h3":"145","practice/speaking/b05-ls-u03-h1":"146","practice/speaking/b05-ls-u03-h2":"147","practice/speaking/b05-ls-u03-h3":"148","practice/speaking/b05-ls-u04-h1":"149","practice/speaking/b05-ls-u04-h2":"150","practice/speaking/b05-ls-u04-h3":"151","practice/speaking/b05-ls-u05-h1":"152","practice/speaking/b05-ls-u05-h2":"153","practice/speaking/b05-ls-u05-h3":"154","practice/speaking/b05-ls-u06-h1":"155","practice/speaking/b05-ls-u06-h2":"156","practice/speaking/b05-ls-u06-h3":"157","practice/speaking/b05-ls-u07-h1":"158","practice/speaking/b05-ls-u07-h2":"159","practice/speaking/b05-ls-u07-h3":"160","practice/speaking/b05-ls-u08-h1":"161","practice/speaking/b05-ls-u08-h2":"162","practice/speaking/b05-ls-u08-h3":"163","practice/speaking/b05-ls-u09-h1":"164","practice/speaking/b05-ls-u09-h2":"165","practice/speaking/b05-ls-u09-h3":"166","practice/speaking/b05-ls-u10-h1":"167","practice/speaking/b05-ls-u10-h2":"168","practice/speaking/b05-ls-u10-h3":"169","practice/speaking/media":"170"},"mediaRelease":"v953a0d6967283833","updatedPages":["classroom/index.html","comic.html","feedback/index.html","index.html","morning-read/index.html","practice/index.html","practice/pe/b01-u01/comic.html","practice/pe/b01-u01/index.html","practice/pe/b01-u02/comic.html","practice/pe/b01-u02/index.html","practice/pe/b01-u03/comic.html","practice/pe/b01-u03/index.html","practice/pe/b01-u04/comic.html","practice/pe/b01-u04/index.html","practice/pe/b01-u05/comic.html","practice/pe/b01-u05/index.html","practice/pe/b01-u06/comic.html","practice/pe/b01-u06/index.html","practice/pe/b01-u07/comic.html","practice/pe/b01-u07/index.html","practice/pe/b01-u08/comic.html","practice/pe/b01-u08/index.html","practice/pe/b02-u01/comic.html","practice/pe/b02-u01/index.html","practice/pe/b02-u02/comic.html","practice/pe/b02-u02/index.html","practice/pe/b02-u03/comic.html","practice/pe/b02-u03/index.html","practice/pe/b02-u04/comic.html","practice/pe/b02-u04/index.html","practice/pe/b02-u05/comic.html","practice/pe/b02-u05/index.html","practice/pe/b02-u06/comic.html","practice/pe/b02-u06/index.html","practice/pe/b02-u07/comic.html","practice/pe/b02-u07/index.html","practice/pe/b02-u08/comic.html","practice/pe/b02-u08/index.html","practice/pe/b03-u01/comic.html","practice/pe/b03-u01/index.html","practice/pe/b03-u03/comic.html","practice/pe/b03-u03/index.html","practice/pe/b03-u04/comic.html","practice/pe/b03-u04/index.html","practice/pe/b03-u05/comic.html","practice/pe/b03-u05/index.html","practice/pe/b03-u06/comic.html","practice/pe/b03-u06/index.html","practice/pe/b03-u07/comic.html","practice/pe/b03-u07/index.html","practice/pe/b03-u08/comic.html","practice/pe/b03-u08/index.html","practice/pe/b04-u01/comic.html","practice/pe/b04-u01/index.html","practice/pe/b04-u02/comic.html","practice/pe/b04-u02/index.html","practice/pe/b04-u03/comic.html","practice/pe/b04-u03/index.html","practice/pe/b04-u04/comic.html","practice/pe/b04-u04/index.html","practice/pe/b04-u05/comic.html","practice/pe/b04-u05/index.html","practice/pe/b04-u06/comic.html","practice/pe/b04-u06/index.html","practice/pe/b04-u07/comic.html","practice/pe/b04-u07/index.html","practice/pe/b04-u08/comic.html","practice/pe/b04-u08/index.html","practice/pe/b05-u01/comic.html","practice/pe/b05-u01/index.html","practice/pe/b05-u02/comic.html","practice/pe/b05-u02/index.html","practice/pe/b05-u03/comic.html","practice/pe/b05-u03/index.html","practice/pe/b05-u04/comic.html","practice/pe/b05-u04/index.html","practice/pe/b05-u05/comic.html","practice/pe/b05-u05/index.html","practice/pe/b05-u06/comic.html","practice/pe/b05-u06/index.html","practice/pe/b05-u07/comic.html","practice/pe/b05-u07/index.html","practice/pe/b05-u08/comic.html","practice/pe/b05-u08/index.html","practice/pe/b05-u09/comic.html","practice/pe/b05-u09/index.html","practice/pe/b05-u10/comic.html","practice/pe/b05-u10/index.html","practice/preview-p1.html","practice/review.html","practice/speaking.html","practice/teaching.html","student.html"]};
const RELEASE = SETTINGS.release;
const ROUTER_REVISION = "v2fa62f64f538f9b0";
const PAGE_REFRESH = new Map([
  ["classroom/index.html", "_media/pages/v9c876e555ffe0ccc/classroom/index-reading-refresh-20261215-reset-20261218.html"],
  ["courseware/index.html", "_media/pages/v953a0d6967283833/courseware/index-reading-refresh-20261215.html"],
  ["courseware/units/B02-LS-U02.html", "_media/pages/v953a0d6967283833/courseware/units/B02-LS-U02-reading-refresh-20261215.html"],
  ["courseware/units/B05-LS-U06.html", "_media/pages/v953a0d6967283833/courseware/units/B05-LS-U06-reading-refresh-20261215.html"],
  ["homework.html", "_media/pages/v953a0d6967283833/homework-reading-refresh-20261215.html"],
  ["index.html", "_media/pages/v9c876e555ffe0ccc/index-unit-tests-20261220.html"],
  ["morning-read/index.html", "_media/pages/v9c876e555ffe0ccc/morning-read/index-sentence-20261215-reading-refresh-20261215.html"],
  ["practice/index.html", "_media/pages/v9c876e555ffe0ccc/practice/unit-practice-listening-h123-20261220.html"],
  ["practice/pe/b01-u01/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u01/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u02/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u02/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u03/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u03/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u04/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u04/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u05/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u05/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u06/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u06/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u07/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u07/index-reading-refresh-20261215.html"],
  ["practice/pe/b01-u08/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b01-u08/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u01/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u01/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u02/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u02/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u03/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u03/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u04/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u04/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u05/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u05/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u06/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u06/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u07/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u07/index-reading-refresh-20261215.html"],
  ["practice/pe/b02-u08/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b02-u08/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u01/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u01/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u03/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u03/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u04/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u04/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u05/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u05/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u06/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u06/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u07/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u07/index-reading-refresh-20261215.html"],
  ["practice/pe/b03-u08/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b03-u08/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u01/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u01/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u02/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u02/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u03/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u03/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u04/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u04/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u05/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u05/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u06/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u06/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u07/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u07/index-reading-refresh-20261215.html"],
  ["practice/pe/b04-u08/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b04-u08/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u01/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u01/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u02/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u02/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u03/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u03/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u04/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u04/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u05/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u05/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u06/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u06/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u07/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u07/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u08/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u08/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u09/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u09/index-reading-refresh-20261215.html"],
  ["practice/pe/b05-u10/index.html", "_media/pages/v9c876e555ffe0ccc/practice/pe/b05-u10/index-reading-refresh-20261215.html"],
  ["practice/preview-p1.html", "_media/pages/v9c876e555ffe0ccc/practice/preview-p1-reading-refresh-20261215.html"],
  ["practice/speaking.html", "_media/pages/v9c876e555ffe0ccc/practice/speaking-sentence-20261215-reading-refresh-20261215-speaking-reset-20261218.html"],
  ["practice/teaching.html", "_media/pages/v9c876e555ffe0ccc/practice/teaching-listening-h123-20261220.html"],
]);
const MEDIA = SETTINGS.mediaRelease;
const UPDATED = new Set(SETTINGS.updatedPages);
const PAGES = new Set(SETTINGS.pages);
const PAGE_FILES = new Map([
  ["practice/speaking.html", "practice/speaking-sentence-20261215.html"],
  ["morning-read/index.html", "morning-read/index-sentence-20261215.html"],
  ["practice/index.html", "practice/reading-20261210-7aa980d39643-index.html"],
  ["practice/teaching.html", "practice/reading-20261210-7aa980d39643-teaching.html"],
]);
const SHARDS = SETTINGS.shards;
const ASSET = /\.(?:mp3|wav|m4a|ogg|opus|aac|flac|webm|mp4|mov|png|webp|jpe?g|svg|gif|avif|bmp|ico|tiff?|pdf)$/i;
const manifestCache = new Map();
const courseVideoFallbackPath = "courseware/units/_video-fallback/";
const speakingVideoMirrors = new Map([
  ["https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-faststart-20261219/b1-u02-dfcb7bade5de.mp4", {"path":"/unlock-media-morning-03/speaking-opening-20261222/b1-u02-dfcb7bade5de.mp4","preferMirror":false}],
  ["https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-20261216/b2-u08-807418502ea2.mp4", {"path":"/unlock-media-classroom/speaking-opening-20261222/b2-u08-807418502ea2.mp4","preferMirror":false}],
  ["https://github.com/chaoimhinalmansour/unlockanswers.github.io/releases/download/unlock-speaking-video-20261216/b3-u05-f7925ae8b507.mp4", {"path":"/unlock-media-morning-02/speaking-opening-20261222/b3-u05-279191c5c2a8.mp4","preferMirror":true}],
]);
const speakingMirrorUntil = new Map();
const courseVideoReleaseAssets = new Map([["05b6368b8a3f6c4d2f181192-L5LS-U04.mp4",778954090],["07a7f6ad75803a976433ec92-L1LS-U01.mp4",778943091],["0b5ed67d57ce1a658a54ccc1-L4RW-U01.mp4",778926914],["0f0eb159ff8bc374082458a6-L5RW-U03.mp4",779007435],["144dac23dd2c0f1958a6f013-L4LS-U02.mp4",778964912],["18021dbb7106f6602d7e0177-L2RW-U07.mp4",778963553],["1c6ec8ebe079c0ef91431f25-L3LS-U06.mp4",778952796],["20bd536ee64b7cc11364e9bb-L1LS-U03.mp4",778947552],["2c0f7a1543ae9fe075e44671-L3RW-U08.mp4",779003728],["33131c0bed23eac805c8c034-L1LS-U07.mp4",778942112],["3334357a68123ef2de3e57be-L5LS-U01.mp4",778947871],["36866d5a1f52803022fdb4ad-L5LS-U02.mp4",778944170],["3727019cdfa086d52b4f8289-85df17d6f8841853f8b968bf866ffa66996d108181297b70151bcd5cfc2a9d86.mp4",778938951],["381742f0fbbd19a72c41371a-L4RW-U04.mp4",779009486],["382a813399ed8ee5e70c8cd0-L3RW-U01.mp4",778984132],["3918725b60495570c92d9d36-L1RW-U01.mp4",778943657],["3c3149e0d3810e1d7720fab3-L1LS-U05.mp4",778954368],["3ecd92f8bc6f7191449253ef-L4LS-U03.mp4",778950121],["40acaea546645ee09b7a3c87-L5LS-U03.mp4",778983905],["42f13412ccb470c62c3d3333-L5RW-U06.mp4",778999600],["442ce4955fdea6b9157c6ddc-L5RW-U01.mp4",779008849],["44330b080a0b7f3cdbfe8f67-L5RW-U08.mp4",778962156],["46bcc2c38ce90acfff63c5eb-L1RW-U05.mp4",778949464],["4b28a425fc70daef019cca5f-L3LS-U04.mp4",778957317],["4c3d64400f29cf01ff9b0b59-L4RW-U02.mp4",778955151],["575f4f49b1b7b1d7db82ec38-L2RW-U02.mp4",778945331],["58462ae3163f28db40188c12-L1LS-U02.mp4",778941508],["596b2e1e2dbd90f5dcef7400-L2RW-U04.mp4",778995819],["5df0fa8f605da9bb4360537b-L3LS-U03.mp4",778983249],["5e7490bab26a107544e58980-L5RW-U07.mp4",778955607],["5ec7d5b7291479bae8b4b43c-L5RW-U04.mp4",778999485],["5ed3b724bbd1369e687cb490-L2LS-U05.mp4",778997305],["614715eac9747eb954b116f4-L1RW-U07.mp4",779001579],["615c2792578eddc0210286f2-L3RW-U06.mp4",778978031],["618dae74ea75a7b1cc78629e-L4LS-U04.mp4",778972491],["62e5e2899f0d23bd65572f62-L3RW-U03.mp4",778952512],["65a6c0478b984032943d195e-L3LS-U08.mp4",778938947],["66c2be53bbcf1826e7d422f5-L5RW-U010.mp4",778976560],["67bbb73f72df485b91cf7acb-L5LS-U05.mp4",779006179],["68a188aa7762249777e3009c-L3LS-U01.mp4",778942565],["68eed2583d646d86831a4142-L3RW-U02.mp4",779004818],["6c5eaea6c83125a605860089-L1RW-U02.mp4",778992015],["6e1ab025dcdf0c187475db90-L1LS-U04.mp4",778959752],["6f3016685f50781abdb2098a-L4RW-U05.mp4",778958956],["6fbd74adcf45ca12b18504e6-L5RW-U09.mp4",779011561],["717bda4a3364315d30d1f529-L2LS-U08.mp4",778973466],["7261f9779b7910bf6f3bd463-L4LS-U06.mp4",778957974],["79ffadfa79a4e069999b6085-L1RW-U08.mp4",778969187],["8099ec6aa15934adc4d326f5-L4LS-U01.mp4",778987834],["80aeb8e9d4d7aead8baa4722-L5LS-U06.mp4",779000770],["83d89daa6a54103699ee9074-L2RW-U06.mp4",778993254],["83dd722a6d213351adbfff90-L2RW-U05.mp4",778971322],["85658c75225b9db37d0dac6c-L2RW-U03.mp4",778975119],["868071335386cd6ff953cfb1-L1LS-U08.mp4",778967688],["86a04a5043de87c99f0bf0a8-L5RW-U02.mp4",778940474],["8827a0fd60c6028ff3b5afcc-L5LS-U07.mp4",778964192],["8ed83f4b2f986ff5417a8855-L3RW-U07.mp4",778960017],["92530c7ced8a4c81131ec6ce-L3LS-U02.mp4",778988678],["92bf437a446f89b4d688e6dd-L4RW-U08.mp4",778951107],["936e1f54248f39d6c06ebf99-L2RW-U08.mp4",778979968],["93da1ee9a9e6ec566e9d2d7f-L5LS-U010.mp4",779010152],["97567a3f5ab91f5b884790d0-L1RW-U06.mp4",778946197],["9a627ea5e881912e927deb12-L1RW-U03.mp4",778961398],["9b3cb2382df685321ef23c39-L4RW-U07.mp4",778946765],["B02-LS-U01-classroom-clean-20261122.mp4",779470455],["B02-RW-U01-classroom-clean-20261122.mp4",779470456],["a494c3f04e4f0b6af3e8a36e-L4RW-U06.mp4",778994135],["a5fbc925eb17a6640df7f49d-1450a160a08a7f57bda147a8b098b90769b5bf3d16670053d60259f0de51b1f7.mp4",778940506],["a86eafde431b2ee080e33382-L3LS-U07.mp4",778967000],["a9a29eaf7e1f1592fce8deb3-L5LS-U09.mp4",778989620],["ae57575140658a8ca8d6a922-L2LS-U02.mp4",778968821],["b5e021e186d4f75c141fac08-L4LS-U05.mp4",778945634],["bbd311e45d81b27c5e2010db-L5LS-U08.mp4",778981482],["bc062261701d2b19f4e36372-L4LS-U07.mp4",778953397],["c39a16b0450e077883b91c88-L4LS-U08.mp4",778995842],["c39e7e908459bcc1e0f7ac61-L1RW-U04.mp4",778993135],["c3af2b924e4dd637bda25aef-L3RW-U04.mp4",778984713],["c4324bd293d1024543620ed6-L2LS-U07.mp4",778941181],["c4ff895ff03248e7139c3b8e-L4RW-U03.mp4",779004279],["c510f9cc5f7ccd801325914b-L1LS-U06.mp4",779003459],["dbff4d541c9928ef8d3809c5-L3RW-U05.mp4",778965846],["e9f7d69829cd37ca9e04f4b2-L2LS-U06.mp4",778978274],["ec573b1bb7fde0bdffe3711b-L3LS-U05.mp4",778973335],["ed12048439b9e9107480df8c-L2LS-U03.mp4",778997683],["f712f389d9956ce3e96b4379-L5RW-U05.mp4",778987463],["ff6d2759c4215beb19eb8946-L2LS-U04.mp4",778948799]]);
const transientMediaStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);
const mediaRetryDelays = [0, 225, 650];
let enabledUntil = 0;
let enabled = false;
let checking;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

function relativePath(url) {
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return null;
  try {
    return decodeURIComponent(url.pathname.slice(ROOT.pathname.length));
  } catch {
    return null;
  }
}

const assetPath = path => path.split("/").map(encodeURIComponent).join("/");
const shardKey = path => path.split("/").slice(0, Math.min(3, path.split("/").length - 1)).join("/");

function releaseIsActive() {
  if (Date.now() < enabledUntil) return Promise.resolve(enabled);
  if (checking) return checking;
  checking = (async () => {
    try {
      const response = await fetch(new URL("_media/release.json", ROOT), {
        cache: "no-cache", redirect: "error", credentials: "omit"
      });
      enabled = response.ok && (await response.json()).release === ROUTER_REVISION;
    } catch {
      enabled = false;
    } finally {
      enabledUntil = Date.now() + (enabled ? 20000 : 2000);
      checking = undefined;
    }
    return enabled;
  })();
  return checking;
}

async function fetchMediaWithRetry(address, options) {
  for (const delay of mediaRetryDelays) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const last = delay === mediaRetryDelays.at(-1);
    options.signal?.throwIfAborted();
    try {
      const response = await fetch(address, delay ? { ...options, cache: "reload" } : options);
      if (last || !transientMediaStatuses.has(response.status)) return response;
      void response.body?.cancel().catch(() => {});
    } catch (error) {
      if (last || options.signal?.aborted) throw error;
    }
  }
}

function routeTable(shard) {
  if (!manifestCache.has(shard)) {
    const url = new URL("_media/maps/" + MEDIA + "/" + shard + ".json", ROOT);
    const load = fetchMediaWithRetry(url, { cache: "force-cache", redirect: "error", credentials: "omit" })
      .then(response => {
        if (!response.ok) throw new Error("Media index unavailable");
        return response.json();
      })
      .catch(error => {
        manifestCache.delete(shard);
        throw error;
      });
    manifestCache.set(shard, load);
  }
  return manifestCache.get(shard);
}

async function openPage(request, page) {
  if (!(await releaseIsActive())) return fetch(request);
  try {
    const version = UPDATED.has(page) ? RELEASE : MEDIA;
    const file = PAGE_FILES.get(page) ?? page;
    const stage = new URL(request.url).searchParams.get("stage");
    const videoEdition = page === "practice/speaking.html" && !["vocabulary", "podcast"].includes(stage);
    const target = videoEdition ? "_media/pages/v9c876e555ffe0ccc/practice/speaking-video-edition-20261216-speaking-reset-20261218.html" :
      (PAGE_REFRESH.get(page) ?? "_media/pages/" + version + "/" + file);
    const url = new URL(assetPath(target), ROOT);
    const cache = page.startsWith("courseware/units/") || page === "practice/speaking.html" ? "no-cache" : "force-cache";
    const response = await fetch(url, { cache, redirect: "error", credentials: "omit" });
    if (response.ok) {
      return new Response(response.body, {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }
  } catch {
    // The normal page remains the recovery entry.
  }
  return fetch(request);
}

async function openMedia(request, url, path, shard) {
  // Open exercises retain the media map they were built with across page releases.
  let routes;
  try {
    routes = await routeTable(shard);
  } catch {
    return fetch(request);
  }
  if (!Object.hasOwn(routes, path)) return fetch(request);
  const entry = routes[path];
  const volume = Array.isArray(entry) ? entry[0] : entry;
  const file = Array.isArray(entry) ? entry[1] : path;
  const base = new URL(SETTINGS.bases[volume], ROOT);
  const destination = new URL(assetPath(file), base);
  destination.search = url.search;
  destination.searchParams.set("unlock-media", MEDIA);
  const headers = new Headers();
  for (const name of ["Range", "If-Range"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const response = await fetchMediaWithRetry(destination, {
    method: request.method,
    headers,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: request.signal
  });
  if (response.status !== 404 && response.status !== 410) return response;
  void response.body?.cancel().catch(() => {});
  return fetch(request);
}

function fetchReleaseVideo(request, asset, range = null) {
  const download = "https://api.github.com/repos/chaoimhinalmansour/unlockanswers.github.io/releases/assets/" + asset + "?download=1";
  const headers = { Accept: "application/octet-stream" };
  if (range) headers.Range = range;
  return fetch(download, {
    headers,
    mode: "no-cors",
    credentials: "omit",
    cache: "no-store",
    signal: request.signal,
  });
}

async function fetchSpeakingMirror(request, source) {
  const range = request.headers.get("Range");
  const response = await fetch(new URL(source.path, ROOT), {
    credentials: "omit",
    redirect: "error",
    headers: range ? { Range: range } : {},
    signal: request.signal,
  });
  if (!response.ok || (range && response.status !== 206)) {
    void response.body?.cancel().catch(() => {});
    throw new Error("The speaking video mirror could not serve the requested data");
  }
  speakingMirrorUntil.set(request.url, Date.now() + 90000);
  return response;
}

async function fetchSpeakingVideo(request, source) {
  if (source.preferMirror || Date.now() < (speakingMirrorUntil.get(request.url) || 0)) {
    try {
      return await fetchSpeakingMirror(request, source);
    } catch (error) {
      if (request.signal.aborted) throw error;
      speakingMirrorUntil.delete(request.url);
      if (source.preferMirror) return fetch(request);
    }
  }

  let deadline;
  // Preserve the browser's native Range header on the original route.
  const original = fetch(request);
  try {
    return await Promise.race([
      original,
      new Promise((_, reject) => {
        deadline = setTimeout(() => reject(new Error("Speaking video connection timed out")), 4200);
      }),
    ]);
  } catch (error) {
    if (request.signal.aborted) throw error;
    return Promise.any([original, fetchSpeakingMirror(request, source)]);
  } finally {
    clearTimeout(deadline);
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" && request.method !== "HEAD") return;
  if (request.method === "GET" && request.destination === "video" && request.mode === "no-cors") {
    const source = speakingVideoMirrors.get(request.url);
    if (source) {
      event.respondWith(fetchSpeakingVideo(request, source));
      return;
    }
  }
  const url = new URL(request.url);
  const path = relativePath(url);
  if (path === null || path.startsWith("_media/")) return;
  if (request.method === "GET" && path.startsWith(courseVideoFallbackPath)) {
    const name = path.slice(courseVideoFallbackPath.length);
    if (name === "ready") {
      event.respondWith(new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } }));
      return;
    }
    const asset = courseVideoReleaseAssets.get(name);
    if (asset && request.destination === "video" && request.mode === "no-cors") {
      event.respondWith(fetchReleaseVideo(request, asset));
      return;
    }
  }
  const page = path.endsWith("/") || !path ? path + "index.html" : path;
  if (request.mode === "navigate" && PAGES.has(page)) {
    event.respondWith(openPage(request, page));
    return;
  }
  if (!ASSET.test(path)) return;
  const key = shardKey(path);
  if (!Object.hasOwn(SHARDS, key)) return;
  event.respondWith(openMedia(request, url, path, SHARDS[key]));
});
