const html=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
module.exports=html.slice(html.indexOf('const RankCycle='),html.indexOf('</script>',html.indexOf('const RankCycle=')))+'\n';
