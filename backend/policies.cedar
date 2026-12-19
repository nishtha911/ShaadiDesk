// Anything not permitted here is refused.
permit(
    principal == Role::"coordinator",
    action in [Action::"viewSlot", Action::"viewBudget", Action::"submitMessage",
               Action::"viewProposals", Action::"decideProposal"],
    resource
);
permit(principal == Role::"relative", action == Action::"viewSlot", resource);
permit(principal == Role::"vendor", action == Action::"submitMessage", resource);
permit(principal == Role::"vendor", action == Action::"viewSlot", resource)
when { context.callerVendor != "" && context.callerVendor == context.slotVendor };

// The agent may change a booking only when a person approved it.
permit(principal == Agent::"desk", action == Action::"changeBooking", resource)
when { context has approvedBy };
