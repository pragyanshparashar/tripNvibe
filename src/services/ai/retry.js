// Gemini answers "503 high demand" (and now and then 500) in about a second
// when it is overloaded, and the same call usually succeeds a moment later.
// Retrying those is cheap. Other errors are not retried: 400 is our fault,
// 429 is a quota that will not reset in seconds, and a timeout has already
// used up its time.
const RETRYABLE_CODES = new Set([500, 503]);

function readErrorCode(error){
    const match = /"code"\s*:\s*(\d+)/.exec(error?.message || "");
    return match ? Number(match[1]) : null;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs task() up to `attempts` times, pausing delayMs, then 2x delayMs, and so
// on between tries. Only overload errors are retried.
async function retryOnOverload(task, { attempts, delayMs, label = "call", sleep = wait }){
    for (let attempt = 1; ; attempt++) {
        try {
            return await task();
        } catch (error) {
            const code = readErrorCode(error);
            if (!RETRYABLE_CODES.has(code) || attempt >= attempts) throw error;
            console.log(`GEMINI: ${label} overloaded (code ${code}), retry ${attempt} of ${attempts - 1}`);
            await sleep(delayMs * attempt);
        }
    }
}

module.exports = { retryOnOverload, readErrorCode };
