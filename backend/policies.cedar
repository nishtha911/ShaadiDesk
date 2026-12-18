permit(
    principal == Role::"coordinator",
    action in [Action::"viewSlot", Action::"viewBudget"],
    resource
);
permit(principal == Role::"relative", action == Action::"viewSlot", resource);
permit(principal == Role::"vendor", action == Action::"viewSlot", resource)
when { context.callerVendor != "" && context.callerVendor == context.slotVendor };
