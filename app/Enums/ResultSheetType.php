<?php

namespace App\Enums;

enum ResultSheetType: string
{
  case Session = 'session';
  case MidTerm = 'mid-term';
  case FullTerm = 'full-term';
}
