import app from './app.js'
import { config } from './core/config.js'

app.listen(config.PORT, () => {
  console.log(`API sẵn sàng: http://localhost:${config.PORT}/api/health`)
})
