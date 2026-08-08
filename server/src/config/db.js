import { neon } from '@neondatabase/serverless'
import config from './env.js'

let sqlClient = null

function getClient() {
    if (sqlClient != null) {
        return sqlClient
    }

    if (!config.databaseUrl) {
        throw new Error('databaseUrl is missing or incorrect.')
    }

    sqlClient = neon(config.databaseUrl)
    return sqlClient
}

export function sql(query, params = []) {
    return getClient().query(query, params)
}