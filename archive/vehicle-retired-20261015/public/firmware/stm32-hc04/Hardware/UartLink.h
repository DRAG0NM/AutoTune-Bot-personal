#ifndef UART_LINK_H
#define UART_LINK_H
#include "stm32f10x.h"
#include <stdint.h>
void UartLink_Init(uint8_t port, USART_TypeDef *uart);
int UartLink_Send(uint8_t port, const char *text);
void UartLink_IRQHandler(uint8_t port, USART_TypeDef *uart);
#endif
