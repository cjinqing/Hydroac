// HydroOJ plugin: view solution when best score >= threshold (default 60)
// Domain-level config key: plugins.sol-60s.threshold
// Example domain config:
// {
//   "plugins": {
//     "sol-60s": { "threshold": 60 }
//   }
// }

const DEFAULT_THRESHOLD = 60;

type Ctx = any;

// Properly declare required Cordis injections to avoid "without inject" errors
module.exports.name = 'sol-60s';
module.exports.inject = ['app', 'model', 'config', 'logger', 'database', 'db'];

function resolveThreshold(ctx: Ctx, domain: any): number {
	const domainCfg = domain?.config || domain?.settings || {};
	const pluginCfg =
		domainCfg?.plugins?.['sol-60s'] ||
		ctx.config?.plugins?.['sol-60s'] ||
		{};
	const threshold =
		typeof pluginCfg.threshold === 'number' ? pluginCfg.threshold : DEFAULT_THRESHOLD;
	return threshold;
}

async function getBestScore(ctx: Ctx, userId: any, problemId: any, domainId?: any): Promise<number> {
	try {
		// Try multiple ways to access the database/models
		let submissionModel = null;
		
		// Try different ways to access submission model
		if (ctx.model?.submission) {
			submissionModel = ctx.model.submission;
		} else if (ctx.model?.Submission) {
			submissionModel = ctx.model.Submission;
		} else if (ctx.db) {
			// Use database directly with proper MongoDB methods
			const query: any = { pid: problemId, uid: userId };
			if (domainId) query.domain = domainId;

			// Use countDocuments instead of deprecated count()
			const submissions = await ctx.db.collection('submission')
				.find(query)
				.sort({ score: -1, _id: -1 })
				.limit(1)
				.toArray();

			if (!submissions || submissions.length === 0) return 0;

			const best = submissions[0];
			if (typeof best.score === 'number') return best.score;

			const status = String(best.status || '').toLowerCase();
			if (status === 'accepted' || status === 'ac') return 100;
			return 0;
		}

		if (submissionModel) {
			const query: any = { pid: problemId, uid: userId };
			if (domainId) query.domain = domainId;

			const best = await submissionModel.findOne(query)
				.sort({ score: -1, _id: -1 })
				.lean();
			
			if (!best) return 0;

			if (typeof best.score === 'number') return best.score;

			const status = String(best.status || '').toLowerCase();
			if (status === 'accepted' || status === 'ac') return 100;
		}

		return 0;
	} catch (error) {
		ctx.logger?.error?.('[sol-60s] Error getting best score:', error);
		return 0;
	}
}

function extractPidFromPath(path: string): string | null {
	const m1 = path.match(/^\/p\/([^/]+)\/solution(?:\/|$)/i);
	if (m1) return m1[1];
	const m2 = path.match(/^\/problem\/([^/]+)\/solution(?:\/|$)/i);
	if (m2) return m2[1];
	return null;
}

function isSolutionRoute(path: string): boolean {
	return /^\/p\/[^/]+\/solution(\/|$)/i.test(path) ||
		/^\/problem\/[^/]+\/solution(\/|$)/i.test(path);
}

module.exports.apply = async function apply(ctx: Ctx) {
	// Ensure all required dependencies are available before proceeding
	if (!ctx.app) {
		ctx.logger?.error?.('[sol-60s] ctx.app is not available - missing app injection');
		return;
	}

	if (!ctx.app.use) {
		ctx.logger?.warn?.('[sol-60s] ctx.app.use is not available; middleware not installed.');
		return;
	}

	// Verify database access
	if (!ctx.db && !ctx.model) {
		ctx.logger?.warn?.('[sol-60s] Neither ctx.db nor ctx.model is available - plugin may not work correctly');
	}

	ctx.app.use(async (c: any, next: Function) => {
		try {
			const path: string = c.path || c.request?.path || '';

			if (!isSolutionRoute(path)) {
				return next();
			}

			const user = c.state?.user || c.user;
			if (!user) {
				c.status = 401;
				c.body = { error: 'unauthorized', message: 'Login required' };
				return;
			}

			const pidFromPath = extractPidFromPath(path);
			const pid = c.params?.pid || pidFromPath;
			if (!pid) {
				return next();
			}

			const domain = c.state?.domain;
			const domainId = domain?._id || domain?.id;
			const threshold = resolveThreshold(ctx, domain);

			const userId = user._id || user.id || user.uid || user.userId;

			const bestScore = await getBestScore(ctx, userId, pid, domainId);
			if (bestScore >= threshold) {
				return next();
			}

			c.status = 403;
			c.body = { 
				error: 'solution_view_forbidden', 
				message: `Score ${bestScore} < threshold ${threshold}. Current best score: ${bestScore}` 
			};
		} catch (err) {
			// Defensive: never crash the whole app from plugin
			ctx.logger?.error?.('[sol-60s] middleware error', err);
			return next();
		}
	});

	ctx.logger?.info?.('[sol-60s] Plugin loaded successfully - solution visible when best score >= threshold');
};