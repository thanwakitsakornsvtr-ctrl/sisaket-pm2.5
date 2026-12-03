import { runCollectionCycle } from '../services/collectorService.js'

runCollectionCycle()
  .then((res) => {
    console.log('Collector run completed:', res)
  })
  .catch((err) => {
    console.error('Collector run failed:', err)
    process.exit(1)
  })
