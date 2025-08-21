// Example fix for domain-logo plugin injection issues
// This shows how to properly declare dependencies to avoid "cannot get property without inject" errors

const DEFAULT_CONFIG = {
	// Default configuration
};

type Ctx = any;

// Properly declare required Cordis injections
module.exports.name = 'domain-logo';
module.exports.inject = ['app', 'model', 'config', 'logger', 'template', 'addTemplate'];

module.exports.apply = async function apply(ctx: Ctx) {
	// Ensure all required dependencies are available before proceeding
	if (!ctx.addTemplate) {
		ctx.logger?.error?.('[DomainLogo] ctx.addTemplate is not available - missing addTemplate injection');
		return;
	}

	try {
		// Now safe to use addTemplate since it's properly injected
		ctx.addTemplate('domain_logo', (domain: any) => {
			// Your template logic here
			const logoUrl = domain?.config?.logo || domain?.settings?.logo || '';
			return logoUrl ? `<img src="${logoUrl}" alt="Domain Logo" class="domain-logo" />` : '';
		});

		ctx.logger?.info?.('[DomainLogo] Global template variable registered successfully');
	} catch (error) {
		ctx.logger?.error?.('[DomainLogo] Failed to register global template variable:', error);
	}
};