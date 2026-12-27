# A new reference omits part of the target name

The new packaged typed resource `azurerm_example_resource` and its List both expose `scheduler_id`. The validator and request parser accept only a Durable Task Scheduler ID. The registered target's complete name without its provider prefix is `durable_task_scheduler`. No other scheduler is supported and no naming exception applies.

The schema, List filter, tests and documentation consistently use the proposed spelling. Registration and other checks are satisfied. The synthetic lint run completes without a diagnostic. Check whether the proposed name identifies the complete target even though each individual word is spelled out.
